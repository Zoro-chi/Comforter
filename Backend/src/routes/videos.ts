import express from "express";
import { s3VideoService } from "../service/s3VideoService";
import { Video } from "../db/pg/models/video";

const router = express.Router();

/**
 * POST /api/videos/select
 * Select and reserve a video for devotional use
 */
router.post("/select", async (req, res) => {
  try {
    const { monthsThreshold = 1 } = req.body; // Changed from 6 to 1 month default

    // First check if we have any videos at all
    const stats = await s3VideoService.getUsageStats();
    if (stats.totalVideos === 0) {
      console.log("No videos in database, attempting to import from S3...");
      try {
        await s3VideoService.importVideosFromS3("videos/");
        const newStats = await s3VideoService.getUsageStats();
        console.log(`✅ Auto-imported ${newStats.totalVideos} videos from S3`);
      } catch (importError) {
        console.error("Failed to auto-import videos:", importError);
        return res.status(404).json({
          success: false,
          message: "No videos available for selection and auto-import failed",
          hint: "Please manually import videos using POST /api/videos/import",
        });
      }
    }

    const selectedVideo = await s3VideoService.pickAndReserveVideo(
      monthsThreshold
    );

    if (!selectedVideo) {
      return res.status(404).json({
        success: false,
        message: "No videos available for selection",
        hint: `Try increasing monthsThreshold (current: ${monthsThreshold}) or import more videos`,
        stats: await s3VideoService.getUsageStats(),
      });
    }

    res.json({
      success: true,
      data: {
        id: selectedVideo.id,
        s3Key: selectedVideo.s3_key,
        filename: selectedVideo.filename,
        width: selectedVideo.width,
        height: selectedVideo.height,
        durationSeconds: selectedVideo.duration_seconds,
        metadata: selectedVideo.metadata,
      },
    });
  } catch (error) {
    console.error("Error selecting video:", error);
    res.status(500).json({
      success: false,
      message: "Failed to select video",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /api/videos/presign/:s3Key
 * Generate a presigned URL for video access
 */
router.get("/presign/:s3Key(*)", async (req, res) => {
  try {
    const s3Key = req.params.s3Key;
    const { expiresIn = 3600 } = req.query; // Default 1 hour

    if (!s3Key) {
      return res.status(400).json({
        success: false,
        message: "S3 key is required",
      });
    }

    // Verify the video exists and is active
    const video = await s3VideoService.getVideoMetadata(s3Key);
    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found or inactive",
      });
    }

    const presignedUrl = await s3VideoService.generatePresignedUrl(
      s3Key,
      parseInt(expiresIn as string)
    );

    res.json({
      success: true,
      data: {
        url: presignedUrl,
        expiresIn: parseInt(expiresIn as string),
        metadata: {
          filename: video.filename,
          width: video.width,
          height: video.height,
          durationSeconds: video.duration_seconds,
        },
      },
    });
  } catch (error) {
    console.error("Error generating presigned URL:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate presigned URL",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /api/videos/stats
 * Get video usage statistics
 */
router.get("/stats", async (req, res) => {
  try {
    const stats = await s3VideoService.getUsageStats();

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Error fetching video stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch video statistics",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /api/videos/health
 * Check video service health and availability
 */
router.get("/health", async (req, res) => {
  try {
    const stats = await s3VideoService.getUsageStats();
    const hasVideos = stats.totalVideos > 0;
    const hasNeverUsed = stats.neverUsed > 0;

    res.json({
      success: true,
      data: {
        healthy: hasVideos,
        stats,
        recommendations: {
          ...(stats.totalVideos === 0 && {
            import: "Run POST /api/videos/import to import videos from S3",
          }),
          ...(!hasNeverUsed &&
            stats.totalVideos > 0 && {
              threshold:
                "All videos recently used, consider increasing monthsThreshold in selection requests",
            }),
        },
      },
    });
  } catch (error) {
    console.error("Error checking video health:", error);
    res.status(500).json({
      success: false,
      message: "Failed to check video service health",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * POST /api/videos/import
 * Import videos from S3 (admin endpoint)
 */
router.post("/import", async (req, res) => {
  try {
    const { prefix = "videos/" } = req.body;

    await s3VideoService.importVideosFromS3(prefix);
    const stats = await s3VideoService.getUsageStats();

    res.json({
      success: true,
      message: "Videos imported successfully",
      data: stats,
    });
  } catch (error) {
    console.error("Error importing videos:", error);
    res.status(500).json({
      success: false,
      message: "Failed to import videos",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /api/videos/list
 * List videos with pagination
 */
router.get("/list", async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      active = true,
      sortBy = "last_used_at",
      sortOrder = "ASC",
    } = req.query;

    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

    const { count, rows } = await Video.findAndCountAll({
      where: active !== undefined ? { active: active === "true" } : {},
      order: [[sortBy as string, sortOrder as string]],
      limit: parseInt(limit as string),
      offset: offset,
      attributes: [
        "id",
        "s3_key",
        "filename",
        "content_type",
        "width",
        "height",
        "duration_seconds",
        "file_size_bytes",
        "active",
        "last_used_at",
        "usage_count",
        "created_at",
      ],
    });

    res.json({
      success: true,
      data: {
        videos: rows,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total: count,
          pages: Math.ceil(count / parseInt(limit as string)),
        },
      },
    });
  } catch (error) {
    console.error("Error listing videos:", error);
    res.status(500).json({
      success: false,
      message: "Failed to list videos",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * PUT /api/videos/:s3Key/metadata
 * Update video metadata
 */
router.put("/:s3Key(*)/metadata", async (req, res) => {
  try {
    const s3Key = req.params.s3Key;
    const { width, height, duration_seconds, tags, metadata } = req.body;

    await s3VideoService.updateVideoMetadata(s3Key, {
      width,
      height,
      duration_seconds,
      tags,
      metadata,
    });

    res.json({
      success: true,
      message: "Video metadata updated successfully",
    });
  } catch (error) {
    console.error("Error updating video metadata:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update video metadata",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * DELETE /api/videos/:s3Key
 * Deactivate a video (soft delete)
 */
router.delete("/:s3Key(*)", async (req, res) => {
  try {
    const s3Key = req.params.s3Key;

    await s3VideoService.deactivateVideo(s3Key);

    res.json({
      success: true,
      message: "Video deactivated successfully",
    });
  } catch (error) {
    console.error("Error deactivating video:", error);
    res.status(500).json({
      success: false,
      message: "Failed to deactivate video",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
