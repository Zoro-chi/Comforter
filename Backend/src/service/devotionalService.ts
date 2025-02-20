import DevotionalRepository from '../repository/devotional';
import { NotFoundError } from '../utils/error/errors';

const getDevotionalById = async (devotionalId: string) => {
  const devotional = await DevotionalRepository.findDevotionalById(devotionalId);
  if (!devotional) {
    throw new NotFoundError('Devotional not found');
  }
  return { status: 200, data: devotional };
};

export { getDevotionalById };