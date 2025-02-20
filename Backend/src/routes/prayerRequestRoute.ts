import { Router } from 'express';
import { getPrayerById, createPrayer } from '../service/prayerService';
import { PrayerRequestDTO } from '../dto';

const prayerRequestRouter = Router();


prayerRequestRouter.get('/:id', async (req, res) => {
  const prayerId = req.params.id;
  const result = await getPrayerById(prayerId);
  res.status(result.status).json(result.data);
});

prayerRequestRouter.post('/', async (req, res) => {
  const prayerRequestDTO: PrayerRequestDTO = req.body;
  const result = await createPrayer(prayerRequestDTO);
  res.status(result.status).json(result.data);
});

export default prayerRequestRouter;