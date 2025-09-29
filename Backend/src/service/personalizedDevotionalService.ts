import PersonalizedDevotionalRepository from "../repository/personalizedDevotional";
import {
  PersonalizedDevotionalDTO,
  CreatePersonalizedDevotionalDTO,
} from "../dto/personalizedDevotional";
import PersonalizedDevotional from "../db/pg/models/personalizedDevotional";

// Helper function to convert PersonalizedDevotional model to DTO
const toDTO = (
  devotional: PersonalizedDevotional
): PersonalizedDevotionalDTO => {
  const dto: PersonalizedDevotionalDTO = {
    id: devotional.id,
    userId: devotional.userId,
    date: devotional.date,
    title: devotional.title,
    content: devotional.content,
    anchor_verse: devotional.anchor_verse,
    daily_theme: devotional.daily_theme,
    action_step: devotional.action_step,
    reflection_question: devotional.reflection_question,
    user_preferences: devotional.user_preferences,
    generation_timestamp: devotional.generation_timestamp.toISOString(),
    createdAt: devotional.createdAt?.toISOString(),
    updatedAt: devotional.updatedAt?.toISOString(),
  };

  // Add video metadata if available
  if (devotional.video_id && devotional.video_url) {
    dto.video = {
      videoId: devotional.video_id,
      title: devotional.video_title || "",
      url: devotional.video_url,
      thumbnail: devotional.video_thumbnail,
      channelTitle: devotional.video_channel_title,
      channelThumbnail: devotional.video_meta?.channelThumbnail,
      description: devotional.video_description,
    };
  }

  return dto;
};

export const savePersonalizedDevotional = async (
  data: PersonalizedDevotionalDTO
): Promise<PersonalizedDevotionalDTO> => {
  const [devotional] =
    await PersonalizedDevotionalRepository.upsertPersonalizedDevotional(data);
  return toDTO(devotional);
};

export const getPersonalizedDevotionalByUserAndDate = async (
  userId: string,
  date: string
): Promise<PersonalizedDevotionalDTO | null> => {
  const devotional = await PersonalizedDevotionalRepository.findByUserAndDate(
    userId,
    date
  );
  return devotional ? toDTO(devotional) : null;
};

export const getPersonalizedDevotionalById = async (
  id: number
): Promise<PersonalizedDevotionalDTO | null> => {
  const devotional = await PersonalizedDevotionalRepository.findById(id);
  return devotional ? toDTO(devotional) : null;
};

export const getPersonalizedDevotionalHistory = async (
  userId: string,
  limit: number = 30,
  offset: number = 0
): Promise<PersonalizedDevotionalDTO[]> => {
  const devotionals = await PersonalizedDevotionalRepository.findByUserId(
    userId,
    limit,
    offset
  );
  return devotionals.map(toDTO);
};

export const updatePersonalizedDevotional = async (
  id: number,
  updateData: Partial<PersonalizedDevotionalDTO>
): Promise<PersonalizedDevotionalDTO | null> => {
  const devotional =
    await PersonalizedDevotionalRepository.updatePersonalizedDevotional(
      id,
      updateData
    );
  return devotional ? toDTO(devotional) : null;
};

export const deletePersonalizedDevotional = async (
  id: number
): Promise<PersonalizedDevotionalDTO | null> => {
  const devotional =
    await PersonalizedDevotionalRepository.deletePersonalizedDevotional(id);
  return devotional ? toDTO(devotional) : null;
};

export const getDevotionalSubscribers = async (): Promise<string[]> => {
  return await PersonalizedDevotionalRepository.getDevotionalSubscribers();
};

export const getDevotionalsByDateRange = async (
  startDate: string,
  endDate: string
): Promise<PersonalizedDevotionalDTO[]> => {
  const devotionals =
    await PersonalizedDevotionalRepository.getDevotionalsByDateRange(
      startDate,
      endDate
    );
  return devotionals.map(toDTO);
};


export const getRecentThemes = async (
  userId: string,
  monthsBack: number = 8
): Promise<string[]> => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsBack);
  
  const devotionals = await PersonalizedDevotionalRepository.findRecentThemes(
    userId,
    cutoffDate.toISOString().split('T')[0]
  );
  
  return devotionals.map(d => d.daily_theme).filter(theme => theme);
};
