import express, { NextFunction, Request, Response } from "express";
import * as service from "../service/personalizedDevotionalService";
import { validateRequest } from "../utils/validator";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";

const router = express.Router();

// GET /api/personalized-devotionals/check - Check if devotional exists for user and date
router.get(
  "/check",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { user_id, date } = req.query;

      if (!user_id || !date) {
        return res.status(400).json({
          error: "user_id and date parameters are required",
        });
      }

      const devotional = await service.getPersonalizedDevotionalByUserAndDate(
        user_id as string,
        date as string
      );

      return res.status(200).json({
        exists: devotional !== null,
        devotional: devotional,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/personalized-devotionals/save - Save a personalized devotional
router.post(
  "/save",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const devotionalData = req.body;

      if (!devotionalData.user_id || !devotionalData.date) {
        return res.status(400).json({
          error: "user_id and date are required",
        });
      }

      // Map snake_case fields to camelCase for service layer
      const mappedData = {
        ...devotionalData,
        userId: devotionalData.user_id, // Map user_id to userId
      };

      // Remove the snake_case field to avoid confusion
      delete mappedData.user_id;

      const savedDevotional = await service.savePersonalizedDevotional(
        mappedData
      );

      return res.status(201).json({
        success: true,
        devotional: savedDevotional,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/personalized-devotionals/today/:userId - Get today's personalized devotional for user
router.get(
  "/today/:userId",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.userId;
      const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format

      // Check if requesting user is accessing their own devotional
      if (req.user.id !== userId) {
        return res.status(403).json({ error: "Unauthorized access" });
      }

      const devotional = await service.getPersonalizedDevotionalByUserAndDate(
        userId,
        today
      );

      if (!devotional) {
        return res.status(404).json({
          error: "No personalized devotional found for today",
        });
      }

      return res.status(200).json({ devotional });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/personalized-devotionals/history/:userId - Get devotional history for user
router.get(
  "/history/:userId",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.userId;
      const { limit = 30, offset = 0 } = req.query;

      // Check if requesting user is accessing their own devotionals
      if (req.user.id !== userId) {
        return res.status(403).json({ error: "Unauthorized access" });
      }

      const devotionals = await service.getPersonalizedDevotionalHistory(
        userId,
        parseInt(limit as string),
        parseInt(offset as string)
      );

      return res.status(200).json({ devotionals });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/personalized-devotionals/subscribers - Get users subscribed to daily devotionals (admin only)
router.get(
  "/subscribers",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // TODO: Add admin authentication middleware here
      const subscribers = await service.getDevotionalSubscribers();

      return res.status(200).json({ users: subscribers });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
