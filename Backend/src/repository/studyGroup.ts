import StudyGroup, { IStudyGroup } from '../db/mongoose/models/studyGroup';

class StudyGroupRepository {
  async createStudyGroup(studyGroupData: Partial<IStudyGroup>): Promise<IStudyGroup> {
    const studyGroup = new StudyGroup(studyGroupData);
    return studyGroup.save();
  }

  async findStudyGroupById(studyGroupId: string): Promise<IStudyGroup | null> {
    return StudyGroup.findById(studyGroupId).exec();
  }

  async findStudyGroupsByUserId(userId: string): Promise<IStudyGroup[]> {
    return StudyGroup.find({ members: userId }).exec();
  }

  async updateStudyGroup(studyGroupId: string, updateData: Partial<IStudyGroup>): Promise<IStudyGroup | null> {
    return StudyGroup.findByIdAndUpdate(studyGroupId, updateData, { new: true }).exec();
  }

  async deleteStudyGroup(studyGroupId: string): Promise<IStudyGroup | null> {
    return StudyGroup.findByIdAndDelete(studyGroupId).exec();
  }
}

export default new StudyGroupRepository();