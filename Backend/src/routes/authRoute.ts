import express, { NextFunction, Request, Response } from 'express';
import * as service from '../service/authService';
import { validateRequest } from '../utils/validator';
import { UserDTO, UserProfileSchema } from '../dto';

const router = express.Router();

router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const err = validateRequest<UserDTO>(req.body, UserProfileSchema);
    if (err) return res.status(400).json({ err });

    const response = await service.registerUser(req.body);
    return res.status(201).json({ response });
  } catch (error) {
    next(error);
  }
});

router.post('/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.verifyUser(req.body);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.loginUser(req.body);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;