import DevotionalRepository from "../repository/devotional";
import { DevotionalDTO, CreateDevotionalDTO } from "../dto/devotional";
import Devotional from "../db/pg/models/devotional";

// Helper function to convert Devotional model to DTO
const toDTO = (devotional: Devotional): DevotionalDTO => {
  return {
    id: devotional.id,
    title: devotional.title,
    content: devotional.content,
    userId: devotional.userId,
    createdAt: devotional.createdAt?.toISOString(),
    updatedAt: devotional.updatedAt?.toISOString(),
  };
};

export const createDevotional = async (
  data: CreateDevotionalDTO & { userId: number }
): Promise<DevotionalDTO> => {
  const devotional = await DevotionalRepository.createDevotional({
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return toDTO(devotional);
};

export const getDevotionalById = async (
  devotionalId: string
): Promise<DevotionalDTO | null> => {
  const devotional = await DevotionalRepository.findDevotionalById(
    devotionalId
  );
  return devotional ? toDTO(devotional) : null;
};

export const getDailyDevotionalsByUserId = async (
  userId: string
): Promise<DevotionalDTO[]> => {
  const devotionals = await DevotionalRepository.findDailyDevotionalsByUserId(
    userId
  );
  return devotionals.map(toDTO);
};

export const updateDevotional = async (
  devotionalId: string,
  devotionalData: DevotionalDTO
): Promise<DevotionalDTO | null> => {
  const updatedData = {
    ...devotionalData,
    createdAt: devotionalData.createdAt
      ? new Date(devotionalData.createdAt)
      : new Date(),
    updatedAt: devotionalData.updatedAt
      ? new Date(devotionalData.updatedAt)
      : new Date(),
  };
  const devotional = await DevotionalRepository.updateDevotional(
    devotionalId,
    updatedData
  );
  return devotional ? toDTO(devotional) : null;
};

export const deleteDevotional = async (
  devotionalId: string
): Promise<DevotionalDTO | null> => {
  const devotional = await DevotionalRepository.deleteDevotional(devotionalId);
  return devotional ? toDTO(devotional) : null;
};
