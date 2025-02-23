import StudyGroup, { StudyGroupCreationAttributes } from '../db/pg/models/studyGroup';
import { Op } from 'sequelize';

class StudyGroupRepository {
  async createStudyGroup(studyGroupData: StudyGroupCreationAttributes): Promise<StudyGroup> {
    return await StudyGroup.create(studyGroupData);
  }

  async findStudyGroupById(studyGroupId: string): Promise<StudyGroup | null> {
    return await StudyGroup.findByPk(studyGroupId);
  }

  async findStudyGroupByName(name: string): Promise<StudyGroup | null> {
    return await StudyGroup.findOne({ where: { name } });
  }

  async findStudyGroupsByUserId(userId: string): Promise<StudyGroup[]> {
    return await StudyGroup.findAll({ where: { members: { [Op.contains]: [userId] } } });
  }

  async updateStudyGroup(studyGroupId: string, studyGroupData: Partial<StudyGroupCreationAttributes>): Promise<StudyGroup | null> {
    const studyGroup = await StudyGroup.findByPk(studyGroupId);
    if (studyGroup) {
      await studyGroup.update(studyGroupData);
      return studyGroup;
    }
    return null;
  }

  async findAllStudyGroups(): Promise<StudyGroup[]> {
    return await StudyGroup.findAll();
  }

  async deleteStudyGroup(studyGroupId: string): Promise<StudyGroup | null> {
    const studyGroup = await StudyGroup.findByPk(studyGroupId);
    if (studyGroup) {
      await studyGroup.destroy();
      return studyGroup;
    }
    return null;
  }
}

export default new StudyGroupRepository();