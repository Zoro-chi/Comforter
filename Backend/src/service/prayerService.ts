import PrayerRepository from "../repository/prayerRequest";
import { PrayerDTO } from "../dto/prayerRequest";
import PrayerRequest from "../db/pg/models/prayerRequest";

// Helper function to convert PrayerRequest model to DTO
const toDTO = (prayer: PrayerRequest): PrayerDTO => {
  return {
    id: String(prayer.id),
    userId: String(prayer.userId),
    content: prayer.content,
    createdAt: prayer.createdAt.toISOString(),
    updatedAt: prayer.updatedAt.toISOString(),
  };
};

export const getAllPrayers = async (): Promise<PrayerDTO[]> => {
  const prayers = await PrayerRepository.findAllPrayers();
  return prayers.map(toDTO);
};

export const createPrayerRequest = async (userId: number, content: string) => {
  const prayerRequest = await PrayerRepository.createPrayer({
    userId,
    content,
  });
  return toDTO(prayerRequest);
};

export const getPrayerById = async (
  prayerId: string
): Promise<PrayerDTO | null> => {
  const prayer = await PrayerRepository.findPrayerById(prayerId);
  return prayer ? toDTO(prayer) : null;
};

export const getPrayersByUserId = async (
  userId: string
): Promise<PrayerDTO[]> => {
  const prayers = await PrayerRepository.findPrayersByUserId(userId);
  return prayers.map(toDTO);
};

export const updatePrayer = async (
  prayerId: string,
  prayerData: Partial<PrayerDTO>
): Promise<PrayerDTO | null> => {
  const prayer = await PrayerRepository.updatePrayer(prayerId, {
    userId: Number(prayerData.userId),
    content: prayerData.content!,
  });

  return prayer ? toDTO(prayer) : null;
};

export const deletePrayer = async (
  prayerId: string
): Promise<PrayerDTO | null> => {
  const prayer = await PrayerRepository.deletePrayer(prayerId);
  return prayer ? toDTO(prayer) : null;
};
