import PersonalizedDevotional from "../db/pg/models/personalizedDevotional";
import { PersonalizedDevotionalDTO } from "../dto/personalizedDevotional";
import { Op } from "sequelize";

class PersonalizedDevotionalRepository {
  async createPersonalizedDevotional(
    devotionalData: PersonalizedDevotionalDTO
  ): Promise<PersonalizedDevotional> {
    return await PersonalizedDevotional.create({
      ...devotionalData,
      generation_timestamp: devotionalData.generation_timestamp
        ? new Date(devotionalData.generation_timestamp)
        : new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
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
      };

      // Remove undefined values
      Object.keys(processedUpdateData).forEach(
        (key) =>
          processedUpdateData[key as keyof typeof processedUpdateData] ===
            undefined &&
          delete processedUpdateData[key as keyof typeof processedUpdateData]
      );

      return await devotional.update(processedUpdateData);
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
    };

    // Remove the id field for upsert
    const { id, ...upsertData } = processedData;

    const [devotional, created] = await PersonalizedDevotional.upsert(
      upsertData
    );

    return [devotional, created || false];
  }
}

export default new PersonalizedDevotionalRepository();
