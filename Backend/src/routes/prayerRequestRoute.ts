import express, { NextFunction, Request, Response } from 'express';
import { validateRequest } from '../utils/validator';
import { createPrayerRequest, getAllPrayers, getPrayerById, getPrayersByUserId, updatePrayer, deletePrayer } from '../service/prayerService';
import { PrayerDTO, PrayerSchema } from '../dto/prayerRequest';
import { RequestAuthourizer, AuthenticatedRequest } from '../middleware/auth';

const router = express.Router();

router.get('/', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await getAllPrayers();
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// router.post('/', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
//   try {
//     const err = validateRequest<PrayerDTO>(req.body, PrayerSchema);
//     if (err) return res.status(400).json({ err });

//     const response = await service.createPrayer(req.body);
//     return res.status(201).json({ response });
//   } catch (error) {
//     next(error);
//   }
// });

router.post('/', RequestAuthourizer, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { content } = req.body;
    const userId = req.user.id; // Assuming user ID is available in the request object
    const prayerRequest = await createPrayerRequest(userId, content);
    return res.status(201).json({ prayerRequest });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await getPrayerById(req.params.id);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await getPrayersByUserId(req.params.userId);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await updatePrayer(req.params.id, req.body);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await deletePrayer(req.params.id);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;