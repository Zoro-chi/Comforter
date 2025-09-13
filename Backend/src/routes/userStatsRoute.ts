import express, { NextFunction, Request, Response } from "express";
import {
  recordUserActivity,
  getUserStats,
  initializeUserStats,
} from "../service/userStatsService";
import {
  markDevotionalComplete,
  getDevotionalProgress,
  getUserDevotionalStats,
} from "../service/devotionalProgressService";
import { RequestAuthourizer } from "../middleware/auth";

const router = express.Router();

// Record user activity (devotional completion, prayer, etc.)
router.post(
  "/:id/activity",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = Number(req.params.id);
      const { activityType, activityDate, metadata = {} } = req.body;

      // Validate required fields
      if (!activityType || !activityDate) {
        return res.status(400).json({
          error: "activityType and activityDate are required",
        });
      }

      // Validate activity type
      const validActivityTypes = ["devotional", "prayer", "reflection"];
      if (!validActivityTypes.includes(activityType)) {
        return res.status(400).json({
          error: "activityType must be one of: devotional, prayer, reflection",
        });
      }

      // Validate date format (YYYY-MM-DD)
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(activityDate)) {
        return res.status(400).json({
          error: "activityDate must be in YYYY-MM-DD format",
        });
      }

      const result = await recordUserActivity({
        userId,
        activityDate,
        activityType,
        metadata,
      });

      return res.status(200).json({
        response: {
          status: 200,
          data: result,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get user statistics
router.get(
  "/:id/stats",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = Number(req.params.id);
      const stats = await getUserStats(userId);

      return res.status(200).json({
        response: {
          status: 200,
          data: stats,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Initialize user stats (useful for new users)
router.post(
  "/:id/stats/initialize",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = Number(req.params.id);
      const stats = await initializeUserStats(userId);

      return res.status(200).json({
        response: {
          status: 200,
          data: stats,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Mark a specific devotional as complete
router.post(
  "/:id/devotionals/:devotionalId/complete",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = Number(req.params.id);
      const devotionalId = req.params.devotionalId; // Keep as string (UUID)
      const { readingSeconds } = req.body;

      // Validate devotional ID (basic UUID format check)
      if (!devotionalId || typeof devotionalId !== "string") {
        return res.status(400).json({
          error: "Invalid devotional ID",
        });
      }

      // Mark the specific devotional as complete
      const { newCompletion, progress } = await markDevotionalComplete({
        userId,
        devotionalId,
        readingSeconds: readingSeconds || 0,
      });

      // If this is a new completion, also record the general daily activity
      if (newCompletion) {
        const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format
        await recordUserActivity({
          userId,
          activityDate: today,
          activityType: "devotional",
          metadata: { devotionalId },
        });
      }

      return res.status(200).json({
        response: {
          status: 200,
          data: {
            newCompletion,
            progress,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Check if a devotional is completed
router.get(
  "/:id/devotionals/:devotionalId/progress",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = Number(req.params.id);
      const devotionalId = req.params.devotionalId; // Keep as string (UUID)

      // Validate devotional ID (basic UUID format check)
      if (!devotionalId || typeof devotionalId !== "string") {
        return res.status(400).json({
          error: "Invalid devotional ID",
        });
      }

      const progress = await getDevotionalProgress(userId, devotionalId);

      return res.status(200).json({
        response: {
          status: 200,
          data: progress || {
            user_id: userId,
            devotional_id: devotionalId,
            completed: false,
            completed_at: null,
            reading_seconds: 0,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get devotional completion stats for user
router.get(
  "/:id/devotionals/stats",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = Number(req.params.id);
      const stats = await getUserDevotionalStats(userId);

      return res.status(200).json({
        response: {
          status: 200,
          data: stats,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
