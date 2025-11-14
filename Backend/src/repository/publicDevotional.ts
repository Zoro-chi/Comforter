import PublicDevotional from "../db/pg/models/publicDevotional";
import { CreatePublicDevotionalDTO } from "../dto/publicDevotional";
import { Op } from "sequelize";

class PublicDevotionalRepository {
  async createPublicDevotional(
    devotionalData: CreatePublicDevotionalDTO
  ): Promise<PublicDevotional> {
    const processedData = {
      date: devotionalData.date,
      title: devotionalData.title,
      devotional_text: devotionalData.devotionalText,
      anchor_verse: devotionalData.anchorVerse,
      daily_theme: devotionalData.dailyTheme,
      opening_prayer: devotionalData.openingPrayer,
      closing_prayer: devotionalData.closingPrayer,
      reflection_questions: devotionalData.reflectionQuestions,
      action_step: devotionalData.actionStep,
      scripture_references: devotionalData.scriptureReferences,
      prayer_points: devotionalData.prayerPoints,
      next_suggested_reading: devotionalData.nextSuggestedReading,
      special_day: devotionalData.specialDay,
      theme: devotionalData.theme,
      estimated_reading_time: devotionalData.estimatedReadingTime || 5,
      generation_timestamp: devotionalData.generationTimestamp || new Date(),
      video_s3_key: devotionalData.videoS3Key, // Add S3 key for background video
      // Map nested video object to individual database fields
      ...(devotionalData.video && {
        video_id: devotionalData.video.videoId,
        video_title: devotionalData.video.title,
        video_url: devotionalData.video.url,
        video_thumbnail: devotionalData.video.thumbnail,
        video_channel_title: devotionalData.video.channelTitle,
        video_channel_thumbnail: devotionalData.video.channelThumbnail,
        video_description: devotionalData.video.description,
        video_meta: devotionalData.video,
      }),
    };

    return await PublicDevotional.create(processedData);
  }

  async findByDate(date: string): Promise<PublicDevotional | null> {
    return await PublicDevotional.findOne({
      where: {
        date,
      },
      order: [["created_at", "DESC"]],
    });
  }

  async findTodaysDevotional(): Promise<PublicDevotional | null> {
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format
    return await this.findByDate(today);
  }

  async findRecentDevotionals(limit: number = 30): Promise<PublicDevotional[]> {
    return await PublicDevotional.findAll({
      limit,
      order: [["date", "DESC"]],
    });
  }

  async upsertPublicDevotional(
    devotionalData: CreatePublicDevotionalDTO
  ): Promise<[PublicDevotional, boolean]> {
    const processedData = {
      date: devotionalData.date,
      title: devotionalData.title,
      devotional_text: devotionalData.devotionalText,
      anchor_verse: devotionalData.anchorVerse,
      daily_theme: devotionalData.dailyTheme,
      opening_prayer: devotionalData.openingPrayer,
      closing_prayer: devotionalData.closingPrayer,
      reflection_questions: devotionalData.reflectionQuestions,
      action_step: devotionalData.actionStep,
      scripture_references: devotionalData.scriptureReferences,
      prayer_points: devotionalData.prayerPoints,
      next_suggested_reading: devotionalData.nextSuggestedReading,
      special_day: devotionalData.specialDay,
      theme: devotionalData.theme,
      estimated_reading_time: devotionalData.estimatedReadingTime || 5,
      generation_timestamp: devotionalData.generationTimestamp || new Date(),
      video_s3_key: devotionalData.videoS3Key, // Add S3 key for background video
      // Map nested video object to individual database fields
      ...(devotionalData.video && {
        video_id: devotionalData.video.videoId,
        video_title: devotionalData.video.title,
        video_url: devotionalData.video.url,
        video_thumbnail: devotionalData.video.thumbnail,
        video_channel_title: devotionalData.video.channelTitle,
        video_channel_thumbnail: devotionalData.video.channelThumbnail,
        video_description: devotionalData.video.description,
        video_meta: devotionalData.video,
      }),
    };

    const [devotional, created] = await PublicDevotional.upsert(processedData, {
      returning: true,
    });

    return [devotional, created || false];
  }

  async deleteByDate(date: string): Promise<number> {
    return await PublicDevotional.destroy({
      where: {
        date,
      },
    });
  }

  async devotionalExistsForDate(date: string): Promise<boolean> {
    const count = await PublicDevotional.count({
      where: {
        date,
      },
    });
    return count > 0;
  }

  async findSinceDate(since: string): Promise<PublicDevotional[]> {
    return await PublicDevotional.findAll({
      where: {
        date: {
          [Op.gte]: since,
        },
      },
      order: [["date", "DESC"]],
    });
  }

  async findSpecialDayDevotionals(): Promise<PublicDevotional[]> {
    return await PublicDevotional.findAll({
      where: {
        special_day: {
          [Op.ne]: "",
        },
      },
      order: [["date", "DESC"]],
    });
  }
}

export default new PublicDevotionalRepository();
