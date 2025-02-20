import Scripture, { IScripture } from '../db/mongoose/models/scripture';

class ScriptureRepository {
  async createScripture(scriptureData: Partial<IScripture>): Promise<IScripture> {
    const scripture = new Scripture(scriptureData);
    return scripture.save();
  }

  async findScriptureById(scriptureId: string): Promise<IScripture | null> {
    return Scripture.findById(scriptureId).exec();
  }

  async searchScriptures(query: string): Promise<IScripture[]> {
    return Scripture.find({ text: { $regex: query, $options: 'i' } }).exec();
  }

  async updateScripture(scriptureId: string, updateData: Partial<IScripture>): Promise<IScripture | null> {
    return Scripture.findByIdAndUpdate(scriptureId, updateData, { new: true }).exec();
  }

  async deleteScripture(scriptureId: string): Promise<IScripture | null> {
    return Scripture.findByIdAndDelete(scriptureId).exec();
  }
}

export default new ScriptureRepository();