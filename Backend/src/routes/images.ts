import express from "express";
import { s3ImageService } from "../service/s3ImageService";
import { Image } from "../db/pg/models/image";

const router = express.Router();

/**
 * POST /api/images/select
 * Select a random image for card backgrounds
 */
router.post("/select", async (req, res) => {
  try {
    const { monthsThreshold = 6 } = req.body;

    const selectedImage = await s3ImageService.pickRandomImage(monthsThreshold);

    if (!selectedImage) {
      return res.status(404).json({
        success: false,
        message: "No images available for selection",
      });
    }

    res.json({
      success: true,
      data: {
        id: selectedImage.id,
        s3Key: selectedImage.s3_key,
        filename: selectedImage.filename,
        width: selectedImage.width,
        height: selectedImage.height,
        metadata: selectedImage.metadata,
      },
    });
  } catch (error) {
    console.error("Error selecting image:", error);
    res.status(500).json({
      success: false,
      message: "Failed to select image",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * POST /api/images/select-batch
 * Select multiple unique images for card backgrounds
 */
router.post("/select-batch", async (req, res) => {
  try {
    const { count = 4, monthsThreshold = 6 } = req.body;

    if (count > 10) {
      return res.status(400).json({
        success: false,
        message: "Maximum batch size is 10 images",
      });
    }

    const selectedImages = await s3ImageService.pickMultipleUniqueImages(
      count,
      monthsThreshold
    );

    res.json({
      success: true,
      data: selectedImages.map((image: any) => ({
        id: image.id,
        s3Key: image.s3_key,
        filename: image.filename,
        width: image.width,
        height: image.height,
        metadata: image.metadata,
      })),
    });
  } catch (error) {
    console.error("Error selecting batch images:", error);
    res.status(500).json({
      success: false,
      message: "Failed to select batch images",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /api/images/presign/:s3Key
 * Generate a presigned URL for image access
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

    // Verify the image exists and is active
    const image = await s3ImageService.getImageMetadata(s3Key);
    if (!image) {
      return res.status(404).json({
        success: false,
        message: "Image not found or inactive",
      });
    }

    const presignedUrl = await s3ImageService.generatePresignedUrl(
      s3Key,
      parseInt(expiresIn as string)
    );

    res.json({
      success: true,
      data: {
        url: presignedUrl,
        expiresIn: parseInt(expiresIn as string),
        metadata: {
          filename: image.filename,
          width: image.width,
          height: image.height,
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
 * GET /api/images/stats
 * Get statistics about available images
 */
router.get("/stats", async (req, res) => {
  try {
    const stats = await s3ImageService.getImageStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Error getting image stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get image statistics",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * POST /api/images/import
 * Import images from S3 bucket (admin only)
 */
router.post("/import", async (req, res) => {
  try {
    const { prefix = "images/" } = req.body;

    await s3ImageService.importImagesFromS3(prefix);

    res.json({
      success: true,
      message: "Images imported successfully",
    });
  } catch (error) {
    console.error("Error importing images:", error);
    res.status(500).json({
      success: false,
      message: "Failed to import images",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
