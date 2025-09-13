import {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { sequelize } from "../db/pg/connection";
import { Image } from "../db/pg/models/image";
import { QueryTypes, Transaction, Op } from "sequelize";

interface ImageSelectionResult {
  id: number;
  s3_key: string;
  filename?: string;
  width?: number;
  height?: number;
  metadata?: any;
}

export class S3ImageService {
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
   * Import images from S3 bucket into the database
   * Run this once or periodically to sync new uploads
   */
  async importImagesFromS3(prefix = "images/"): Promise<void> {
    console.log(
      `🖼️ Starting S3 image import from bucket: ${this.bucketName}, prefix: ${prefix}`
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

            // Filter image files by extension
            const isImage = /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(item.Key);
            if (!isImage) {
              continue;
            }

            try {
              // Try to insert, skip if already exists
              await Image.findOrCreate({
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
              console.error(`❌ Error importing image ${item.Key}:`, error);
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
      `✅ Image import complete. Imported: ${importedCount}, Skipped: ${skippedCount}`
    );
  }

  /**
   * Get a random image that hasn't been used recently
   * Similar to video selection but for images
   */
  async pickRandomImage(
    monthsThreshold = 6
  ): Promise<ImageSelectionResult | null> {
    const transaction = await sequelize.transaction();

    try {
      // Calculate the threshold date (images not used within this timeframe)
      const thresholdDate = new Date();
      thresholdDate.setMonth(thresholdDate.getMonth() - monthsThreshold);

      console.log(
        `🎯 Selecting random image not used since: ${thresholdDate.toISOString()}`
      );

      // Get available images that haven't been used recently
      const availableImages = (await sequelize.query(
        `
        SELECT id, s3_key, filename, width, height, metadata
        FROM images 
        WHERE active = true 
          AND (last_used_at IS NULL OR last_used_at < :thresholdDate)
        ORDER BY RANDOM()
        LIMIT 1
        FOR UPDATE SKIP LOCKED
        `,
        {
          replacements: { thresholdDate },
          type: QueryTypes.SELECT,
          transaction,
        }
      )) as ImageSelectionResult[];

      if (availableImages.length === 0) {
        // No images available within threshold, get any active image
        console.log(
          "⚠️ No images within threshold, selecting any active image"
        );

        const fallbackImages = (await sequelize.query(
          `
          SELECT id, s3_key, filename, width, height, metadata
          FROM images 
          WHERE active = true 
          ORDER BY RANDOM()
          LIMIT 1
          FOR UPDATE SKIP LOCKED
          `,
          {
            type: QueryTypes.SELECT,
            transaction,
          }
        )) as ImageSelectionResult[];

        if (fallbackImages.length === 0) {
          await transaction.rollback();
          console.log(
            "❌ No active images found in database, trying S3 directly..."
          );
          return await this.pickRandomImageFromS3();
        }

        const selectedImage = fallbackImages[0];

        // Update the last_used_at timestamp
        await sequelize.query(
          `UPDATE images SET last_used_at = NOW() WHERE id = :id`,
          {
            replacements: { id: selectedImage.id },
            transaction,
          }
        );

        await transaction.commit();
        console.log(`✅ Selected fallback image: ${selectedImage.s3_key}`);
        return selectedImage;
      }

      const selectedImage = availableImages[0];

      // Update the last_used_at timestamp
      await sequelize.query(
        `UPDATE images SET last_used_at = NOW() WHERE id = :id`,
        {
          replacements: { id: selectedImage.id },
          transaction,
        }
      );

      await transaction.commit();
      console.log(`✅ Selected image: ${selectedImage.s3_key}`);
      return selectedImage;
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Error selecting random image:", error);
      throw error;
    }
  }

  /**
   * Fallback method to pick random image directly from S3 when database is empty
   */
  private async pickRandomImageFromS3(): Promise<ImageSelectionResult | null> {
    try {
      console.log("🔄 Fetching images directly from S3...");

      const response = await this.s3Client.send(
        new ListObjectsV2Command({
          Bucket: this.bucketName,
          Prefix: "images/",
          MaxKeys: 1000, // Get up to 1000 images to choose from
        })
      );

      if (!response.Contents || response.Contents.length === 0) {
        console.log("❌ No images found in S3 bucket");
        return null;
      }

      // Filter for image files
      const imageFiles = response.Contents.filter(
        (item) => item.Key && /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(item.Key)
      );

      if (imageFiles.length === 0) {
        console.log("❌ No image files found in S3 bucket");
        return null;
      }

      // Pick a random image
      const randomIndex = Math.floor(Math.random() * imageFiles.length);
      const selectedFile = imageFiles[randomIndex];

      if (!selectedFile.Key) {
        return null;
      }

      const result: ImageSelectionResult = {
        id: 0, // No database ID since this is direct from S3
        s3_key: selectedFile.Key,
        filename: selectedFile.Key.split("/").pop() || selectedFile.Key,
        width: undefined,
        height: undefined,
        metadata: {
          source: "s3_direct",
          file_size: selectedFile.Size,
          last_modified: selectedFile.LastModified,
        },
      };

      console.log(`✅ Selected image from S3: ${result.s3_key}`);
      return result;
    } catch (error) {
      console.error("❌ Error selecting image from S3:", error);
      return null;
    }
  }

  /**
   * Get multiple unique random images that haven't been used recently
   */
  async pickMultipleUniqueImages(
    count: number = 4,
    monthsThreshold = 6
  ): Promise<ImageSelectionResult[]> {
    const transaction = await sequelize.transaction();

    try {
      // Calculate the threshold date (images not used within this timeframe)
      const thresholdDate = new Date();
      thresholdDate.setMonth(thresholdDate.getMonth() - monthsThreshold);

      console.log(
        `🎯 Selecting ${count} unique images not used since: ${thresholdDate.toISOString()}`
      );

      // Get available images that haven't been used recently
      const availableImages = (await sequelize.query(
        `
        SELECT id, s3_key, filename, width, height, metadata
        FROM images 
        WHERE active = true 
          AND (last_used_at IS NULL OR last_used_at < :thresholdDate)
        ORDER BY RANDOM()
        LIMIT :count
        FOR UPDATE SKIP LOCKED
        `,
        {
          replacements: { thresholdDate, count },
          type: QueryTypes.SELECT,
          transaction,
        }
      )) as ImageSelectionResult[];

      let selectedImages = availableImages;

      // If we don't have enough images within threshold, get additional from any active images
      if (selectedImages.length < count) {
        const remainingCount = count - selectedImages.length;
        const usedIds = selectedImages.map((img) => img.id);

        console.log(
          `⚠️ Only ${selectedImages.length}/${count} images within threshold, selecting ${remainingCount} additional active images`
        );

        const additionalImages = (await sequelize.query(
          `
          SELECT id, s3_key, filename, width, height, metadata
          FROM images 
          WHERE active = true 
            AND id NOT IN (${usedIds.length > 0 ? usedIds.join(",") : "0"})
          ORDER BY RANDOM()
          LIMIT :remainingCount
          FOR UPDATE SKIP LOCKED
          `,
          {
            replacements: { remainingCount },
            type: QueryTypes.SELECT,
            transaction,
          }
        )) as ImageSelectionResult[];

        selectedImages = [...selectedImages, ...additionalImages];
      }

      if (selectedImages.length === 0) {
        await transaction.rollback();
        console.log("❌ No active images found in database");
        return [];
      }

      // Update the last_used_at timestamp for all selected images
      const selectedIds = selectedImages.map((img) => img.id);
      await sequelize.query(
        `UPDATE images SET last_used_at = NOW() WHERE id IN (${selectedIds.join(
          ","
        )})`,
        {
          transaction,
        }
      );

      await transaction.commit();
      console.log(`✅ Selected ${selectedImages.length} unique images`);
      return selectedImages;
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Error selecting multiple unique images:", error);
      throw error;
    }
  }

  /**
   * Generate a presigned URL for image access
   */
  async generatePresignedUrl(s3Key: string, expiresIn = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: s3Key,
    });

    return await getSignedUrl(this.s3Client, command, { expiresIn });
  }

  /**
   * Get image metadata from database
   */
  async getImageMetadata(s3Key: string): Promise<Image | null> {
    return await Image.findOne({
      where: { s3_key: s3Key, active: true },
    });
  }

  /**
   * Determine content type based on file extension
   */
  private getContentType(filename: string): string {
    const ext = filename.toLowerCase().split(".").pop();
    switch (ext) {
      case "jpg":
      case "jpeg":
        return "image/jpeg";
      case "png":
        return "image/png";
      case "webp":
        return "image/webp";
      case "gif":
        return "image/gif";
      case "svg":
        return "image/svg+xml";
      default:
        return "image/jpeg"; // Default fallback
    }
  }

  /**
   * Get statistics about images
   */
  async getImageStats(): Promise<{
    total: number;
    active: number;
    recentlyUsed: number;
  }> {
    const [total, active, recentlyUsed] = await Promise.all([
      Image.count(),
      Image.count({ where: { active: true } }),
      Image.count({
        where: {
          active: true,
          last_used_at: {
            [Op.gt]: new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000), // 6 months
          },
        },
      }),
    ]);

    return { total, active, recentlyUsed };
  }
}

// Export singleton instance
export const s3ImageService = new S3ImageService();
