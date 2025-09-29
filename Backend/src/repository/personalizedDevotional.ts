import PersonalizedDevotional from "../db/pg/models/personalizedDevotional";
import { PersonalizedDevotionalDTO } from "../dto/personalizedDevotional";
import { Op } from "sequelize";

class PersonalizedDevotionalRepository {
  async createPersonalizedDevotional(
    devotionalData: PersonalizedDevotionalDTO
  ): Promise<PersonalizedDevotional> {
    const processedData = {
      ...devotionalData,
      generation_timestamp: devotionalData.generation_timestamp
        ? new Date(devotionalData.generation_timestamp)
        : new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      // Map nested video object to individual database fields
      ...(devotionalData.video && {
        video_id: devotionalData.video.videoId,
        video_title: devotionalData.video.title,
        video_url: devotionalData.video.url,
        video_thumbnail: devotionalData.video.thumbnail,
        video_channel_title: devotionalData.video.channelTitle,
        video_description: devotionalData.video.description,
        video_meta: devotionalData.video,
      }),
    };

    // Remove the nested video object since we've mapped its fields
    const { video, ...finalData } = processedData;

    return await PersonalizedDevotional.create(finalData);
  }

  async findByUserAndDate(
    userId: string,
    date: string
  ): Promise<PersonalizedDevotional | null> {
    return await PersonalizedDevotional.findOne({
      where: {
        userId,
        date,
      },
    });
  }

  async findByUserId(
    userId: string,
    limit: number = 30,
    offset: number = 0
  ): Promise<PersonalizedDevotional[]> {
    return await PersonalizedDevotional.findAll({
      where: { userId },
      order: [["date", "DESC"]],
      limit,
      offset,
    });
  }

  async findById(id: number): Promise<PersonalizedDevotional | null> {
    return await PersonalizedDevotional.findByPk(id);
  }

  async updatePersonalizedDevotional(
    id: number,
    updateData: Partial<PersonalizedDevotionalDTO>
  ): Promise<PersonalizedDevotional | null> {
    const devotional = await PersonalizedDevotional.findByPk(id);
    if (devotional) {
      const processedUpdateData = {
        ...updateData,
        generation_timestamp: updateData.generation_timestamp
          ? new Date(updateData.generation_timestamp)
          : undefined,
        createdAt: updateData.createdAt
          ? new Date(updateData.createdAt)
          : undefined,
        updatedAt: new Date(),
        // Map nested video object to individual database fields
        ...(updateData.video && {
          video_id: updateData.video.videoId,
          video_title: updateData.video.title,
          video_url: updateData.video.url,
          video_thumbnail: updateData.video.thumbnail,
          video_channel_title: updateData.video.channelTitle,
          video_description: updateData.video.description,
          video_meta: updateData.video,
        }),
      };

      // Remove undefined values and the video object (since we've mapped its fields)
      const { video, ...finalUpdateData } = processedUpdateData;
      Object.keys(finalUpdateData).forEach(
        (key) =>
          finalUpdateData[key as keyof typeof finalUpdateData] === undefined &&
          delete finalUpdateData[key as keyof typeof finalUpdateData]
      );

      return await devotional.update(finalUpdateData);
    }
    return null;
  }

  async deletePersonalizedDevotional(
    id: number
  ): Promise<PersonalizedDevotional | null> {
    const devotional = await PersonalizedDevotional.findByPk(id);
    if (devotional) {
      await devotional.destroy();
      return devotional;
    }
    return null;
  }

  async getDevotionalSubscribers(): Promise<string[]> {
    // Get unique user IDs who have personalized devotionals
    // In a real implementation, this might query a user preferences table
    // or user settings to see who has subscribed to daily devotionals
    const result = await PersonalizedDevotional.findAll({
      attributes: ["userId"],
      group: ["userId"],
      raw: true,
    });

    return result.map((row: any) => row.userId);
  }

  async getDevotionalsByDateRange(
    startDate: string,
    endDate: string
  ): Promise<PersonalizedDevotional[]> {
    return await PersonalizedDevotional.findAll({
      where: {
        date: {
          [Op.between]: [startDate, endDate],
        },
      },
      order: [
        ["date", "DESC"],
        ["userId", "ASC"],
      ],
    });
  }

  async upsertPersonalizedDevotional(
    devotionalData: PersonalizedDevotionalDTO
  ): Promise<[PersonalizedDevotional, boolean]> {
    // Upsert based on userId and date combination
    const processedData = {
      ...devotionalData,
      generation_timestamp: devotionalData.generation_timestamp
        ? new Date(devotionalData.generation_timestamp)
        : new Date(),
      createdAt: devotionalData.createdAt
        ? new Date(devotionalData.createdAt)
        : new Date(),
      updatedAt: new Date(),
      // Map nested video object to individual database fields
      ...(devotionalData.video && {
        video_id: devotionalData.video.videoId,
        video_title: devotionalData.video.title,
        video_url: devotionalData.video.url,
        video_thumbnail: devotionalData.video.thumbnail,
        video_channel_title: devotionalData.video.channelTitle,
        video_description: devotionalData.video.description,
        video_meta: devotionalData.video,
      }),
    };

    // Remove the id field and video object for upsert
    const { id, video, ...upsertData } = processedData;

    const [devotional, created] = await PersonalizedDevotional.upsert(
      upsertData
    );

    return [devotional, created || false];
  }

  async findRecentThemes(
    userId: string,
    cutoffDate: string
  ): Promise<PersonalizedDevotional[]> {
    return await PersonalizedDevotional.findAll({
      where: {
        userId,
        date: {
          [Op.gte]: cutoffDate,
        },
      },
      attributes: ['daily_theme', 'date'],
      order: [['date', 'DESC']],
    });
  }
}

export default new PersonalizedDevotionalRepository();
