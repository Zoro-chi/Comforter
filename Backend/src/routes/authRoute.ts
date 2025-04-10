import express, { NextFunction, Request, Response } from "express";
import * as service from "../service/authService";
import { validateRequest } from "../utils/validator";
import { UserDTO, UserProfileSchema } from "../dto";

const router = express.Router();

router.post(
  "/register",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const err = validateRequest<UserDTO>(req.body, UserProfileSchema);
      if (err) return res.status(400).json({ err });

      const response = await service.registerUser(req.body);
      return res.status(201).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/verify",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, code } = req.body;
      if (!email || !code) {
        return res
          .status(400)
          .json({ message: "Email and verification code are required" });
      }

      const response = await service.verifyUser({ email, code });
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/login",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Email and password are required" });
      }

      const response = await service.loginUser(email, password);
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/refresh-token",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ message: "Refresh token is required" });
      }

      const response = await service.refreshToken(refreshToken);
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
