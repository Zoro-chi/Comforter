// filepath: /Users/zoro/Desktop/JR/Projects/Comforter/Backend/src/routes/studyGroupRoute.ts
import express, { Request, Response, NextFunction } from 'express';
import * as service from '../service/studyGroupService';
import { validateRequest } from '../utils/validator';
import { StudyGroupDTO, StudyGroupSchema, CreateStudyGroupDTO, CreateStudyGroupSchema } from '../dto/studyGroup';
import { RequestAuthourizer, AuthenticatedRequest } from '../middleware/auth';
import { ValidationError } from '../utils/error/errors';


const router = express.Router();

router.post('/', RequestAuthourizer, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { name, description } = req.body;
    const userId = req.user.id;
    
    // Use CreateStudyGroupSchema instead of StudyGroupSchema
    const err = validateRequest<CreateStudyGroupDTO>(
      { name, description },
      CreateStudyGroupSchema
    );
    if (err) return res.status(400).json({ err });

    const response = await service.createStudyGroup(userId, { 
      name, 
      description, 
      members: [userId.toString()]
    });
    return res.status(201).json({ response });
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
});

router.get('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.getStudyGroupById(req.params.id);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.getStudyGroupsByUserId(req.params.userId);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const err = validateRequest<Partial<StudyGroupDTO>>(req.body, StudyGroupSchema);
    if (err) return res.status(400).json({ err });

    const response = await service.updateStudyGroup(req.params.id, req.body);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', RequestAuthourizer, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.deleteStudyGroup(req.params.id);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;