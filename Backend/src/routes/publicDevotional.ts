import { Router } from "express";
import * as publicDevotionalService from "../service/publicDevotionalService";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";
import publicDevotionalInteractions from "./publicDevotionalInteractions";

const router = Router();

// Mount interaction routes (likes, comments)
router.use(publicDevotionalInteractions);

/**
 * POST /api/devotionals/public
 * Create a new public devotional
 */
router.post("/", async (req, res) => {
  try {
    const devotionalData = req.body;

    // Validate required fields
    if (!devotionalData.date) {
      return res.status(400).json({
        success: false,
        message: "Date is required",
      });
    }

    // Save the devotional
    const savedDevotional = await publicDevotionalService.savePublicDevotional(
      devotionalData
    );

    res.status(201).json({
      success: true,
      message: "Public devotional created successfully",
      data: savedDevotional,
    });
  } catch (error) {
    console.error("Error creating public devotional:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create public devotional",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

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
 * POST /api/devotionals/public
 * Create a new public devotional
 * Used by AI service to save generated devotionals
 */
router.post("/", async (req, res) => {
  try {
    const devotionalData = req.body;

    // Validate required fields
    if (!devotionalData.date) {
      return res.status(400).json({
        success: false,
        message: "Date is required",
      });
    }

    if (!devotionalData.title || !devotionalData.devotional_text) {
      return res.status(400).json({
        success: false,
        message: "Title and devotional text are required",
      });
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(devotionalData.date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    // Transform the data to match backend schema
    const transformedData = {
      date: devotionalData.date,
      title: devotionalData.title,
      devotionalText:
        devotionalData.devotional_text || devotionalData.devotionalText,
      anchorVerse: devotionalData.anchor_verse || devotionalData.anchorVerse,
      dailyTheme: devotionalData.daily_theme || devotionalData.dailyTheme,
      openingPrayer:
        devotionalData.opening_prayer || devotionalData.openingPrayer,
      closingPrayer:
        devotionalData.closing_prayer || devotionalData.closingPrayer,
      reflectionQuestions:
        devotionalData.reflection_questions ||
        devotionalData.reflectionQuestions ||
        [],
      actionStep: devotionalData.action_step || devotionalData.actionStep,
      scriptureReferences:
        devotionalData.scripture_references ||
        devotionalData.scriptureReferences ||
        [],
      prayerPoints:
        devotionalData.prayer_points || devotionalData.prayerPoints || [],
      nextSuggestedReading:
        devotionalData.next_suggested_reading ||
        devotionalData.nextSuggestedReading ||
        [],
      specialDay: devotionalData.special_day || devotionalData.specialDay,
      theme: devotionalData.theme,
      estimatedReadingTime:
        devotionalData.estimated_reading_time ||
        devotionalData.estimatedReadingTime ||
        5,
      generationTimestamp:
        devotionalData.generation_timestamp ||
        devotionalData.generationTimestamp ||
        new Date(),
    };

    const savedDevotional = await publicDevotionalService.savePublicDevotional(
      transformedData
    );

    res.status(201).json({
      success: true,
      data: savedDevotional,
      message: "Public devotional created successfully",
    });
  } catch (error) {
    console.error("Error creating public devotional:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create public devotional",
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

/**
 * GET /api/devotionals/public/recent-verses
 * Get verses used in recent devotionals to avoid repetition
 * Query params: since (ISO date string)
 */
router.get("/recent-verses", async (req, res) => {
  try {
    const { since } = req.query;

    if (!since || typeof since !== "string") {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'since' (date) is required",
      });
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    const verses = await publicDevotionalService.getRecentlyUsedVerses(since);

    res.json({
      success: true,
      verses,
      since,
      count: verses.length,
    });
  } catch (error) {
    console.error("Error fetching recent verses:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch recent verses",
    });
  }
});

export default router;
