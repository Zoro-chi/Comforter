import Devotional, { IDevotional } from '../db/mongoose/models/devotional';

class DevotionalRepository {
  async createDevotional(devotionalData: Partial<IDevotional>): Promise<IDevotional> {
    const devotional = new Devotional(devotionalData);
    return devotional.save();
  }

  async findDevotionalById(devotionalId: string): Promise<IDevotional | null> {
    return Devotional.findById(devotionalId).exec();
  }

  async findDevotionals(): Promise<IDevotional[]> {
    return Devotional.find().exec();
  }

  async updateDevotional(devotionalId: string, updateData: Partial<IDevotional>): Promise<IDevotional | null> {
    return Devotional.findByIdAndUpdate(devotionalId, updateData, { new: true }).exec();
  }

  async deleteDevotional(devotionalId: string): Promise<IDevotional | null> {
    return Devotional.findByIdAndDelete(devotionalId).exec();
  }
}

export default new DevotionalRepository();