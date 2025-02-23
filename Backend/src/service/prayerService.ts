import PrayerRepository from '../repository/prayerRequest';
import { PrayerDTO, PrayerSchema, } from '../dto/prayerRequest';

export const getAllPrayers = async (): Promise<PrayerDTO[]> => {
  const prayers = await PrayerRepository.findAllPrayers();
  return prayers.map(prayer => PrayerSchema.parse(prayer));
};

// export const createPrayer = async (prayerData: PrayerDTO): Promise<PrayerDTO> => {
//   const prayer = await PrayerRepository.createPrayer(PrayerSchema.parse(prayerData));
//   return PrayerSchema.parse(prayer);
// };

export const createPrayerRequest = async (userId: number, content: string) => {
  const prayerRequest = await PrayerRepository.createPrayer({ userId, content });
  return prayerRequest;
};

export const getPrayerById = async (prayerId: string): Promise<PrayerDTO | null> => {
  const prayer = await PrayerRepository.findPrayerById(prayerId);
  return prayer ? PrayerSchema.parse(prayer) : null;
};

export const getPrayersByUserId = async (userId: string): Promise<PrayerDTO[]> => {
  const prayers = await PrayerRepository.findPrayersByUserId(userId);
  return prayers.map(prayer => PrayerSchema.parse(prayer));
};

export const updatePrayer = async (prayerId: string, prayerData: PrayerDTO): Promise<PrayerDTO | null> => {
  const prayer = await PrayerRepository.updatePrayer(prayerId, PrayerSchema.parse(prayerData));
  return prayer ? PrayerSchema.parse(prayer) : null;
};

export const deletePrayer = async (prayerId: string): Promise<PrayerDTO | null> => {
  const prayer = await PrayerRepository.deletePrayer(prayerId);
  return prayer ? PrayerSchema.parse(prayer) : null;
};