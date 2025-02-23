import express, { NextFunction, Request, Response } from 'express';
import * as service from '../service/devotionalService';
import { validateRequest } from '../utils/validator';
import { DevotionalDTO, DevotionalSchema } from '../dto/devotional';
import { RequestAuthourizer,  AuthenticatedRequest} from '../middleware/auth';

const router = express.Router();

router.post('/', RequestAuthourizer, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { title, content } = req.body;
    const userId = req.user.id;

    const err = validateRequest<DevotionalDTO>(
      { title, content, userId },
      DevotionalSchema
    );
    if (err) return res.status(400).json({ err });

    const response = await service.createDevotional({
      title,
      content,
      userId,
      date: new Date().toISOString()
    });
    return res.status(201).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.getDevotionalById(req.params.id);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/daily/:userId', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.getDailyDevotionalsByUserId(req.params.userId);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.updateDevotional(req.params.id, req.body);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.deleteDevotional(req.params.id);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;