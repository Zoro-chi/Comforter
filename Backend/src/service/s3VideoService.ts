import {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { sequelize } from "../db/pg/connection";
import { Video } from "../db/pg/models/video";
import { QueryTypes, Transaction } from "sequelize";

interface VideoSelectionResult {
  id: number;
  s3_key: string;
  filename?: string;
  width?: number;
  height?: number;
  duration_seconds?: number;
  metadata?: any;
}

export class S3VideoService {
  private s3Client: S3Client;
  private bucketName: string;

  constructor() {
    this.s3Client = new S3Client({
      region: process.env.AWS_REGION || "us-east-1",
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });
    this.bucketName = process.env.S3_BUCKET_NAME!;
  }

  /**
   * Import videos from S3 bucket into the database
   * Run this once or periodically to sync new uploads
   */
  async importVideosFromS3(prefix = "videos/"): Promise<void> {
    console.log(
      `🎥 Starting S3 video import from bucket: ${this.bucketName}, prefix: ${prefix}`
    );

    let continuationToken: string | undefined = undefined;
    let importedCount = 0;
    let skippedCount = 0;

    do {
      try {
        const response: ListObjectsV2CommandOutput = await this.s3Client.send(
          new ListObjectsV2Command({
            Bucket: this.bucketName,
            Prefix: prefix,
            ContinuationToken: continuationToken,
          })
        );

        if (response.Contents) {
          for (const item of response.Contents) {
            if (!item.Key) continue;

            // Filter video files by extension
            const isVideo = /\.(mp4|webm|mov|avi|mkv)$/i.test(item.Key);
            if (!isVideo) {
              continue;
            }

            try {
              // Try to insert, skip if already exists
              await Video.findOrCreate({
                where: { s3_key: item.Key },
                defaults: {
                  s3_key: item.Key,
                  filename: item.Key.split("/").pop() || item.Key,
                  file_size_bytes: item.Size || 0,
                  content_type: this.getContentType(item.Key),
                  active: true,
                },
              });

              importedCount++;
            } catch (error) {
              console.error(`❌ Error importing video ${item.Key}:`, error);
              skippedCount++;
            }
          }
        }

        continuationToken = response.NextContinuationToken;
      } catch (error) {
        console.error("❌ Error listing S3 objects:", error);
        throw error;
      }
    } while (continuationToken);

    console.log(
      `✅ Video import complete. Imported: ${importedCount}, Skipped: ${skippedCount}`
    );
  }

  /**
   * Select and reserve a video using proper rotation logic:
   * 1. First, prioritize videos that have never been used
   * 2. Then, select the least recently used video
   * 3. Avoid selecting the same video within 24 hours unless all videos have been used
   */
  async pickAndReserveVideo(
    monthsThreshold = 1 // Keep for backward compatibility but implement better logic
  ): Promise<VideoSelectionResult | null> {
    const transaction = await sequelize.transaction();

    try {
      // Step 1: Try to find videos that have never been used
      const unusedVideos = (await sequelize.query(
        `
        SELECT id, s3_key, filename, width, height, duration_seconds, metadata
        FROM videos
        WHERE active = true 
          AND last_used_at IS NULL
        ORDER BY RANDOM()
        LIMIT 1
        FOR UPDATE SKIP LOCKED
        `,
        {
          type: QueryTypes.SELECT,
          transaction,
        }
      )) as VideoSelectionResult[];

      let selectedVideo = unusedVideos[0];

      // Step 2: If no unused videos, find videos not used in the last 24 hours
      if (!selectedVideo) {
        const recentlyAvoidVideos = (await sequelize.query(
          `
          SELECT id, s3_key, filename, width, height, duration_seconds, metadata
          FROM videos
          WHERE active = true 
            AND last_used_at <= (now() - INTERVAL '24 hours')
          ORDER BY last_used_at ASC, usage_count ASC, RANDOM()
          LIMIT 1
          FOR UPDATE SKIP LOCKED
          `,
          {
            type: QueryTypes.SELECT,
            transaction,
          }
        )) as VideoSelectionResult[];

        selectedVideo = recentlyAvoidVideos[0];
      }

      // Step 3: Last resort - pick the least recently used video (even if recent)
      if (!selectedVideo) {
        console.log(
          `⚠️ All videos used recently, selecting least recently used`
        );

        const fallbackVideos = (await sequelize.query(
          `
          SELECT id, s3_key, filename, width, height, duration_seconds, metadata
          FROM videos
          WHERE active = true
          ORDER BY last_used_at ASC, usage_count ASC, id ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
          `,
          {
            type: QueryTypes.SELECT,
            transaction,
          }
        )) as VideoSelectionResult[];

        selectedVideo = fallbackVideos[0];
      }

      if (!selectedVideo) {
        await transaction.rollback();
        console.log("❌ No videos available in database");
        return null;
      }

      // Mark the video as used
      await sequelize.query(
        `
        UPDATE videos 
        SET last_used_at = now(), 
            usage_count = usage_count + 1,
            updated_at = now()
        WHERE id = :id
        `,
        {
          replacements: { id: selectedVideo.id },
          type: QueryTypes.UPDATE,
          transaction,
        }
      );

      await transaction.commit();

      console.log(
        `✅ Selected video: ${selectedVideo.s3_key} (ID: ${selectedVideo.id})`
      );
      return selectedVideo;
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Error selecting video:", error);
      throw error;
    }
  }

  /**
   * Generate a presigned URL for video access
   */
  async generatePresignedUrl(
    s3Key: string,
    expiresInSeconds = 3600
  ): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: s3Key,
      });

      const signedUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });

      return signedUrl;
    } catch (error) {
      console.error(`❌ Error generating presigned URL for ${s3Key}:`, error);
      throw error;
    }
  }

  /**
   * Get video metadata by S3 key
   */
  async getVideoMetadata(s3Key: string): Promise<Video | null> {
    try {
      return await Video.findOne({
        where: { s3_key: s3Key, active: true },
      });
    } catch (error) {
      console.error(`❌ Error fetching video metadata for ${s3Key}:`, error);
      return null;
    }
  }

  /**
   * Update video metadata (dimensions, duration, etc.)
   */
  async updateVideoMetadata(
    s3Key: string,
    metadata: {
      width?: number;
      height?: number;
      duration_seconds?: number;
      tags?: string[];
      metadata?: any;
    }
  ): Promise<void> {
    try {
      await Video.update(metadata, {
        where: { s3_key: s3Key },
      });
      console.log(`✅ Updated metadata for video: ${s3Key}`);
    } catch (error) {
      console.error(`❌ Error updating video metadata for ${s3Key}:`, error);
      throw error;
    }
  }

  /**
   * Deactivate a video (soft delete)
   */
  async deactivateVideo(s3Key: string): Promise<void> {
    try {
      await Video.update({ active: false }, { where: { s3_key: s3Key } });
      console.log(`✅ Deactivated video: ${s3Key}`);
    } catch (error) {
      console.error(`❌ Error deactivating video ${s3Key}:`, error);
      throw error;
    }
  }

  /**
   * Get usage statistics
   */
  async getUsageStats(): Promise<{
    totalVideos: number;
    activeVideos: number;
    recentlyUsed: number;
    neverUsed: number;
  }> {
    try {
      const [stats] = (await sequelize.query(
        `
        SELECT 
          COUNT(*) as total_videos,
          COUNT(CASE WHEN active = true THEN 1 END) as active_videos,
          COUNT(CASE WHEN active = true AND last_used_at > (now() - INTERVAL '30 days') THEN 1 END) as recently_used,
          COUNT(CASE WHEN active = true AND last_used_at IS NULL THEN 1 END) as never_used
        FROM videos
        `,
        { type: QueryTypes.SELECT }
      )) as any[];

      return {
        totalVideos: parseInt(stats.total_videos),
        activeVideos: parseInt(stats.active_videos),
        recentlyUsed: parseInt(stats.recently_used),
        neverUsed: parseInt(stats.never_used),
      };
    } catch (error) {
      console.error("❌ Error fetching usage stats:", error);
      throw error;
    }
  }

  private getContentType(filename: string): string {
    const ext = filename.toLowerCase().split(".").pop();
    switch (ext) {
      case "mp4":
        return "video/mp4";
      case "webm":
        return "video/webm";
      case "mov":
        return "video/quicktime";
      case "avi":
        return "video/x-msvideo";
      case "mkv":
        return "video/x-matroska";
      default:
        return "video/mp4";
    }
  }
}

// Export singleton instance
export const s3VideoService = new S3VideoService();
