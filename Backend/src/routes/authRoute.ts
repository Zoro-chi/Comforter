import { Router, Request, Response } from "express";
import User from "../db/pg/models/user";
import { verifyFirebaseToken } from "../service/firebaseService";
import admin from "firebase-admin";

const router = Router();

// Extend Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email?: string;
        emailVerified?: boolean;
      };
    }
  }
}

// Sync user from Firebase to PostgreSQL
router.post(
  "/sync-user",
  verifyFirebaseToken,
  async (req: Request, res: Response) => {
    try {
      const { uid, email } = req.user!;
      const { displayName } = req.body;

      // Check if user exists in PostgreSQL
      let user = await User.findOne({
        where: { firebaseUid: uid },
      });

      if (!user) {
        // Create new user in PostgreSQL
        // For anonymous users (no email), use NULL instead of empty string to avoid unique constraint issues
        const userEmail = email || null;

        user = await User.create({
          firebaseUid: uid,
          email: userEmail,
          name: displayName || "User",
          verified: req.user?.emailVerified || false,
        });

        console.log(`Created new user: ${uid} (${email || "anonymous"})`);
      } else {
        // Update existing user data if needed
        await user.update({
          email: email || user.email,
          name: displayName || user.name,
          verified: req.user?.emailVerified || user.verified,
        });

        console.log(`Updated existing user: ${uid} (${email || "anonymous"})`);
      }

      res.json({
        success: true,
        user: {
          id: user.id,
          firebaseUid: user.firebaseUid,
          email: user.email,
          name: user.name,
          themePreference: user.themePreference,
          notificationsEnabled: user.notificationsEnabled,
          verified: user.verified,
          preferences: user.preferences,
        },
      });
    } catch (error) {
      console.error("Sync user error:", error);
      res.status(500).json({
        error: "Failed to sync user",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get user profile
router.get(
  "/profile",
  verifyFirebaseToken,
  async (req: Request, res: Response) => {
    try {
      const { uid } = req.user!;

      const user = await User.findOne({
        where: { firebaseUid: uid },
      });

      if (!user) {
        return res.status(404).json({ error: "User not found in database" });
      }

      res.json({
        user: {
          id: user.id,
          firebaseUid: user.firebaseUid,
          email: user.email,
          name: user.name,
          themePreference: user.themePreference,
          notificationsEnabled: user.notificationsEnabled,
          verified: user.verified,
          preferences: user.preferences,
        },
      });
    } catch (error) {
      console.error("Get profile error:", error);
      res.status(500).json({
        error: "Failed to get user profile",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Update user preferences
router.put(
  "/preferences",
  verifyFirebaseToken,
  async (req: Request, res: Response) => {
    try {
      const { uid } = req.user!;
      const { themePreference, notificationsEnabled, preferences } = req.body;

      const user = await User.findOne({
        where: { firebaseUid: uid },
      });

      if (!user) {
        return res.status(404).json({ error: "User not found in database" });
      }

      await user.update({
        ...(themePreference && { themePreference }),
        ...(typeof notificationsEnabled === "boolean" && {
          notificationsEnabled,
        }),
        ...(preferences && { preferences }),
      });

      res.json({
        success: true,
        user: {
          id: user.id,
          firebaseUid: user.firebaseUid,
          email: user.email,
          name: user.name,
          themePreference: user.themePreference,
          notificationsEnabled: user.notificationsEnabled,
          verified: user.verified,
          preferences: user.preferences,
        },
      });
    } catch (error) {
      console.error("Update preferences error:", error);
      res.status(500).json({
        error: "Failed to update preferences",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Delete user account
router.delete(
  "/account",
  verifyFirebaseToken,
  async (req: Request, res: Response) => {
    try {
      const { uid } = req.user!;

      const user = await User.findOne({
        where: { firebaseUid: uid },
      });

      if (!user) {
        return res.status(404).json({ error: "User not found in database" });
      }

      await user.destroy();

      res.json({
        success: true,
        message: "User account deleted successfully",
      });
    } catch (error) {
      console.error("Delete account error:", error);
      res.status(500).json({
        error: "Failed to delete account",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

export default router;
