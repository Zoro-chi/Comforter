import { Router } from 'express';
import { getUserProfile, updateUserProfile } from '../service/userService';

const userRouter = Router();


userRouter.put('/:id', async (req, res) => {
  const userId = req.params.id;
  const updateData = req.body;
  const result = await updateUserProfile(userId, updateData);
  res.status(result.status).json(result.data);
});

export default userRouter;