import PrayerRepository from '../repository/prayerRequest';
import { PrayerRequestDTO } from '../dto';
import { Schema } from 'mongoose';
import { NotFoundError } from '../utils/error/errors';

const getPrayerById = async (prayerId: string) => {
  const prayer = await PrayerRepository.findPrayerById(prayerId);
  if (!prayer) {
    throw new NotFoundError('Prayer not found');
  }
  return { status: 200, data: prayer };
};

const createPrayer = async (prayerRequestDTO: PrayerRequestDTO) => {
  // Convert string userId to ObjectId
  const prayerData = {
    ...prayerRequestDTO,
    userId: new Schema.Types.ObjectId(prayerRequestDTO.userId),
  };

  const prayer = await PrayerRepository.createPrayer({
    ...prayerData,
    userId: prayerData.userId,
  });
  return { status: 201, data: prayer };
};

export { getPrayerById, createPrayer };