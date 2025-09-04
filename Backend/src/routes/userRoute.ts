import express, { NextFunction, Request, Response } from "express";
import {
  getUserProfile,
  getUserProfileByFirebaseUid,
  updateUserProfile,
  checkEmailExists,
} from "../service/userService";
import {
  getUserPreferences,
  updateUserPreferences,
} from "../service/preferenceService";
import { getPrayersByUserId } from "../service/prayerService";
import { getStudyGroupsByUserId } from "../service/studyGroupService";
import { validateRequest } from "../utils/validator";
import {
  UserDTO,
  UserProfileSchema,
  UserProfileUpdateDTO,
  UserProfileUpdateSchema,
} from "../dto/user";
import { RequestAuthourizer } from "../middleware/auth";

const router = express.Router();

// Get user by Firebase UID (for AI service integration)
router.get(
  "/firebase/:firebaseUid",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const firebaseUid = req.params.firebaseUid;
      const response = await getUserProfileByFirebaseUid(firebaseUid);
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/:id",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await getUserProfile(Number(req.params.id));
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  "/:id",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const err = validateRequest<UserProfileUpdateDTO>(
        req.body,
        UserProfileUpdateSchema
      );
      if (err) return res.status(400).json({ err });

      const response = await updateUserProfile(Number(req.params.id), req.body);
      return res.status(200).json({ response });
    } catch (error: any) {
      if (error.message === "Email is already in use") {
        return res.status(400).json({ error: error.message });
      }
      next(error);
    }
  }
);

router.get(
  "/:id/preferences",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await getUserPreferences(Number(req.params.id));
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  "/:id/preferences",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await updateUserPreferences(
        Number(req.params.id),
        req.body
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/:userId/prayers",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await getPrayersByUserId(req.params.userId);
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/:userId/study-groups",
  RequestAuthourizer,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await getStudyGroupsByUserId(req.params.userId);
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
