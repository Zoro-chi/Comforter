import { Router } from 'express';
import { getScriptureById, searchScriptures } from '../service/scriptureService';

const scriptureRouter = Router();


scriptureRouter.get('/:id', async (req, res) => {
  const scriptureId = req.params.id;
  const result = await getScriptureById(scriptureId);
  res.status(result.status).json(result.data);
});


scriptureRouter.get('/search', async (req, res) => {
  const query = req.query.q as string;
  const result = await searchScriptures(query);
  res.status(result.status).json(result.data);
});

export default scriptureRouter;