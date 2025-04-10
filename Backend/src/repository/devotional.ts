import Devotional from "../db/pg/models/devotional";
import DevotionalCreationAttributes from "../db/pg/models/devotional";
import { DevotionalDTO } from "../dto/devotional";
class DevotionalRepository {
  async createDevotional(
    devotionalData: DevotionalDTO & { userId: number }
  ): Promise<Devotional> {
    const { ...rest } = devotionalData;
    return await Devotional.create({
      ...rest,
      createdAt: devotionalData.createdAt
        ? new Date(devotionalData.createdAt)
        : new Date(),
      updatedAt: devotionalData.updatedAt
        ? new Date(devotionalData.updatedAt)
        : new Date(),
    });
  }

  async findDevotionalById(devotionalId: string): Promise<Devotional | null> {
    return await Devotional.findByPk(devotionalId);
  }

  async findDailyDevotionalsByUserId(userId: string): Promise<Devotional[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return await Devotional.findAll({ where: { userId } });
  }

  async updateDevotional(
    devotionalId: string,
    updateData: Partial<Devotional>
  ): Promise<Devotional | null> {
    const devotional = await Devotional.findByPk(devotionalId);
    if (devotional) {
      return await devotional.update(updateData);
    }
    return null;
  }

  async deleteDevotional(devotionalId: string): Promise<Devotional | null> {
    const devotional = await Devotional.findByPk(devotionalId);
    if (devotional) {
      await devotional.destroy();
      return devotional;
    }
    return null;
  }
}

export default new DevotionalRepository();
