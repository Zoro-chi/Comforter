import StudyGroupRepository from '../repository/studyGroup';
import { StudyGroupDTO, StudyGroupSchema, CreateStudyGroupDTO } from '../dto';
import { NotFoundError, ValidationError } from '../utils/error/errors';

// Helper function to convert StudyGroup model to DTO
const toDTO = (studyGroup: any): StudyGroupDTO => {
  return {
    id: studyGroup.id,
    userId: studyGroup.userId,
    name: studyGroup.name,
    description: studyGroup.description,
    members: studyGroup.members,
    createdAt: studyGroup.createdAt?.toISOString(),
    updatedAt: studyGroup.updatedAt?.toISOString()
  };
};

export const getStudyGroupById = async (studyGroupId: string): Promise<StudyGroupDTO | null> => {
  const studyGroup = await StudyGroupRepository.findStudyGroupById(studyGroupId);
  return studyGroup ? toDTO(studyGroup) : null;
};

export const getStudyGroupsByUserId = async (userId: string): Promise<StudyGroupDTO[]> => {
  const studyGroups = await StudyGroupRepository.findStudyGroupsByUserId(userId);
  return studyGroups.map(toDTO);
};

export const createStudyGroup = async (
  userId: number,
  studyGroupData: CreateStudyGroupDTO
): Promise<StudyGroupDTO> => {
  const existingGroup = await StudyGroupRepository.findStudyGroupByName(studyGroupData.name);
  if (existingGroup) {
    throw new ValidationError('Study group with this name already exists');
  }

  const studyGroup = await StudyGroupRepository.createStudyGroup({
    ...studyGroupData,
    userId,
    members: [userId.toString()],
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return toDTO(studyGroup);
};

export const updateStudyGroup = async (studyGroupId: string, studyGroupData: Partial<StudyGroupDTO>): Promise<StudyGroupDTO | null> => {
  const { createdAt, id, ...updateData } = studyGroupData;
  const studyGroup = await StudyGroupRepository.updateStudyGroup(studyGroupId, {
    ...updateData,
    updatedAt: new Date(),
  });
  if (!studyGroup) {
    throw new NotFoundError('Study group not found');
  }
  return toDTO(studyGroup);
};

export const deleteStudyGroup = async (studyGroupId: string): Promise<StudyGroupDTO | null> => {
  const studyGroup = await StudyGroupRepository.deleteStudyGroup(studyGroupId);
  return studyGroup ? toDTO(studyGroup) : null;
};