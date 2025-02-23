import express, { NextFunction, Request, Response } from 'express';
import  {getUserPreferences, updateUserPreferences} from '../service/preferenceService';
import { RequestAuthourizer } from '../middleware/auth';

const router = express.Router();

router.get('/:id/preferences', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await getUserPreferences(Number(req.params.id));
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.put('/:id/preferences', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await updateUserPreferences(Number(req.params.id), req.body);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;