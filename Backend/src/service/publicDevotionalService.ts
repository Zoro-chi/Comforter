import PublicDevotionalRepository from "../repository/publicDevotional";
import {
  PublicDevotionalDTO,
  CreatePublicDevotionalDTO,
} from "../dto/publicDevotional";
import PublicDevotional from "../db/pg/models/publicDevotional";
import { s3VideoService } from "./s3VideoService";

// Helper function to convert PublicDevotional model to DTO
const toDTO = async (
  devotional: PublicDevotional
): Promise<PublicDevotionalDTO> => {
  const dto: PublicDevotionalDTO = {
    id: devotional.id.toString(),
    date: devotional.date,
    title: devotional.title,
    devotionalText: devotional.devotional_text,
    anchorVerse: devotional.anchor_verse,
    dailyTheme: devotional.daily_theme,
    openingPrayer: devotional.opening_prayer,
    closingPrayer: devotional.closing_prayer,
    reflectionQuestions: devotional.reflection_questions || [],
    actionStep: devotional.action_step,
    scriptureReferences: devotional.scripture_references || [],
    prayerPoints: devotional.prayer_points || [],
    nextSuggestedReading: devotional.next_suggested_reading || [],
    specialDay: devotional.special_day,
    theme: devotional.theme,
    estimatedReadingTime: devotional.estimated_reading_time,
    generationTimestamp: devotional.generation_timestamp?.toISOString(),
    createdAt: devotional.created_at?.toISOString(),
    updatedAt: devotional.updated_at?.toISOString(),
    videoS3Key: devotional.video_s3_key, // Include video S3 key
  };

  // Generate presigned URL for S3 video if available
  if (devotional.video_s3_key) {
    try {
      const presignedUrl = await s3VideoService.generatePresignedUrl(
        devotional.video_s3_key,
        3600
      ); // 1 hour expiry
      dto.videoUrl = presignedUrl;
    } catch (error) {
      console.error(
        `Failed to generate presigned URL for video ${devotional.video_s3_key}:`,
        error
      );
      // Don't fail the entire request if video URL generation fails
    }
  }

  // Add video metadata if available
  if (devotional.video_id && devotional.video_url) {
    dto.video = {
      videoId: devotional.video_id,
      title: devotional.video_title || "",
      url: devotional.video_url,
      thumbnail: devotional.video_thumbnail,
      channelTitle: devotional.video_channel_title,
      channelThumbnail: devotional.video_channel_thumbnail,
      description: devotional.video_description,
    };
  }

  return dto;
};

export const savePublicDevotional = async (
  data: CreatePublicDevotionalDTO
): Promise<PublicDevotionalDTO> => {
  // Automatically assign a video background if not provided
  if (!data.videoS3Key) {
    try {
      const selectedVideo = await s3VideoService.pickAndReserveVideo();
      if (selectedVideo) {
        data.videoS3Key = selectedVideo.s3_key;
        console.log(
          `🎬 Auto-assigned video background: ${selectedVideo.s3_key} (ID: ${selectedVideo.id}) to devotional for ${data.date}`
        );
      }
    } catch (error) {
      console.error(
        "⚠️ Failed to auto-assign video background for devotional:",
        error
      );
      // Continue without video - don't fail devotional creation
    }
  }

  const [devotional] = await PublicDevotionalRepository.upsertPublicDevotional(
    data
  );
  return await toDTO(devotional);
};

export const getTodaysPublicDevotional =
  async (): Promise<PublicDevotionalDTO | null> => {
    const devotional = await PublicDevotionalRepository.findTodaysDevotional();
    return devotional ? await toDTO(devotional) : null;
  };

export const getPublicDevotionalByDate = async (
  date: string
): Promise<PublicDevotionalDTO | null> => {
  const devotional = await PublicDevotionalRepository.findByDate(date);
  return devotional ? await toDTO(devotional) : null;
};

export const getRecentPublicDevotionals = async (
  limit: number = 30
): Promise<PublicDevotionalDTO[]> => {
  const devotionals = await PublicDevotionalRepository.findRecentDevotionals(
    limit
  );
  return Promise.all(
    devotionals.map(async (devotional) => await toDTO(devotional))
  );
};

export const checkPublicDevotionalExists = async (
  date: string
): Promise<boolean> => {
  return await PublicDevotionalRepository.devotionalExistsForDate(date);
};

export const getRecentlyUsedVerses = async (
  since: string
): Promise<string[]> => {
  const devotionals = await PublicDevotionalRepository.findSinceDate(since);

  // Extract anchor verses from devotionals
  const verses = devotionals
    .map((d) => d.anchor_verse)
    .filter((v): v is string => v !== null && v !== undefined);

  return verses;
};

export const regeneratePublicDevotional = async (
  date: string,
  adminId: string
): Promise<void> => {
  // Delete existing devotional for the date to trigger regeneration
  await PublicDevotionalRepository.deleteByDate(date);
  // The scheduler job should pick this up and regenerate
};
