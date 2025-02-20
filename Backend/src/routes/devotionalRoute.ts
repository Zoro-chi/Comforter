import { Router } from 'express';
import { getDevotionalById } from '../service/devotionalService';

const devotionalRouter = Router();

// Get devotional by id
devotionalRouter.get('/:id', async (req, res) => {
  const devotionalId = req.params.id;
  const result = await getDevotionalById(devotionalId);
  res.status(result.status).json(result.data);
});

export default devotionalRouter;