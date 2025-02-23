import Prayer, { PrayerCreationAttributes } from '../db/pg/models/prayerRequest';

class PrayerRepository {
  async createPrayer(prayerData: PrayerCreationAttributes): Promise<Prayer> {
    return await Prayer.create(prayerData);
  }

  async findPrayerById(prayerId: string): Promise<Prayer | null> {
    return await Prayer.findByPk(prayerId);
  }

  async findPrayersByUserId(userId: string): Promise<Prayer[]> {
    return await Prayer.findAll({ where: { userId } });
  }

  async updatePrayer(prayerId: string, prayerData: PrayerCreationAttributes): Promise<Prayer | null> {
    const prayer = await Prayer.findByPk(prayerId);
    if (prayer) {
      await prayer.update(prayerData);
      return prayer;
    }
    return null;
  }

  async findAllPrayers(): Promise<Prayer[]> {
    return await Prayer.findAll();
  }

  async deletePrayer(prayerId: string): Promise<Prayer | null> {
    const prayer = await Prayer.findByPk(prayerId);
    if (prayer) {
      await prayer.destroy();
      return prayer;
    }
    return null;
  }
}

export default new PrayerRepository();