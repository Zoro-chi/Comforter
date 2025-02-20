import PrayerReq, { IPrayerRequest } from '../db/mongoose/models/prayerRequest';

class PrayerRepository {
  async createPrayer(prayerData: Partial<IPrayerRequest>): Promise<IPrayerRequest> {
    const prayer = new PrayerReq(prayerData);
    return prayer.save();
  }

  async findPrayerById(prayerId: string): Promise<IPrayerRequest | null> {
    return PrayerReq.findById(prayerId).exec();
  }

  async findPrayersByUserId(userId: string): Promise<IPrayerRequest[]> {
    return PrayerReq.find({ userId }).exec();
  }

  async updatePrayer(prayerId: string, updateData: Partial<IPrayerRequest>): Promise<IPrayerRequest | null> {
    return PrayerReq.findByIdAndUpdate(prayerId, updateData, { new: true }).exec();
  }

  async deletePrayer(prayerId: string): Promise<IPrayerRequest | null> {
    return PrayerReq.findByIdAndDelete(prayerId).exec();
  }
}

export default new PrayerRepository();