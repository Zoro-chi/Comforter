import { Router } from "express";
import * as publicDevotionalService from "../service/publicDevotionalService";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";
import publicDevotionalInteractions from "./publicDevotionalInteractions";

const router = Router();

// Mount interaction routes (likes, comments)
router.use(publicDevotionalInteractions);

/**
 * GET /api/devotionals/public/today
 * Get today's public devotional
 */
router.get("/today", async (req, res) => {
  try {
    const devotional =
      await publicDevotionalService.getTodaysPublicDevotional();

    if (!devotional) {
      return res.status(404).json({
        success: false,
        message: "No public devotional available for today",
      });
    }

    res.json({
      success: true,
      data: devotional,
    });
  } catch (error) {
    console.error("Error fetching today's public devotional:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch today's devotional",
    });
  }
});

/**
 * GET /api/devotionals/public/:date
 * Get public devotional by specific date (YYYY-MM-DD)
 */
router.get("/:date", async (req, res) => {
  try {
    const { date } = req.params;

    // Validate date format (basic check)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    const devotional = await publicDevotionalService.getPublicDevotionalByDate(
      date
    );

    if (!devotional) {
      return res.status(404).json({
        success: false,
        message: `No public devotional found for ${date}`,
      });
    }

    res.json({
      success: true,
      data: devotional,
    });
  } catch (error) {
    console.error("Error fetching public devotional by date:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch devotional",
    });
  }
});

/**
 * GET /api/devotionals/public/recent/:limit?
 * Get recent public devotionals with optional limit
 */
router.get("/recent/:limit?", async (req, res) => {
  try {
    const limit = parseInt(req.params.limit || "30");

    if (limit < 1 || limit > 100) {
      return res.status(400).json({
        success: false,
        message: "Limit must be between 1 and 100",
      });
    }

    const devotionals =
      await publicDevotionalService.getRecentPublicDevotionals(limit);

    res.json({
      success: true,
      data: devotionals,
      count: devotionals.length,
    });
  } catch (error) {
    console.error("Error fetching recent public devotionals:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch recent devotionals",
    });
  }
});

/**
 * POST /api/devotionals/public/regenerate
 * Admin endpoint to trigger regeneration of devotional for specific date
 * Requires authentication
 */
router.post(
  "/regenerate",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { date } = req.body;
      const userId = req.user?.id;

      if (!date) {
        return res.status(400).json({
          success: false,
          message: "Date is required",
        });
      }

      // Validate date format
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
          success: false,
          message: "Invalid date format. Use YYYY-MM-DD",
        });
      }

      await publicDevotionalService.regeneratePublicDevotional(date, userId);

      res.json({
        success: true,
        message: `Devotional regeneration triggered for ${date}`,
      });
    } catch (error) {
      console.error("Error triggering devotional regeneration:", error);
      res.status(500).json({
        success: false,
        message: "Failed to trigger regeneration",
      });
    }
  }
);

/**
 * GET /api/devotionals/public/exists/:date
 * Check if a devotional exists for a specific date
 */
router.get("/exists/:date", async (req, res) => {
  try {
    const { date } = req.params;

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    const exists = await publicDevotionalService.checkPublicDevotionalExists(
      date
    );

    res.json({
      success: true,
      exists,
      date,
    });
  } catch (error) {
    console.error("Error checking devotional existence:", error);
    res.status(500).json({
      success: false,
      message: "Failed to check devotional existence",
    });
  }
});

export default router;
