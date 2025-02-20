import StudyGroupRepository from '../repository/studyGroup';
import { StudyGroupDTO } from '../dto';
import { Schema } from 'mongoose';
import { NotFoundError } from '../utils/error/errors';

const ObjectId = Schema.Types.ObjectId;

const getStudyGroupById = async (studyGroupId: string) => {
  const studyGroup = await StudyGroupRepository.findStudyGroupById(studyGroupId);
  if (!studyGroup) {
    throw new NotFoundError('Study group not found');
  }
  return { status: 200, data: studyGroup };
};

const createStudyGroup = async (studyGroupDTO: StudyGroupDTO) => {
  const studyGroupData = {
    ...studyGroupDTO,
    members: studyGroupDTO.members.map(member => new ObjectId(member)),
    createdAt: new Date(studyGroupDTO.createdAt),
    updatedAt: new Date(studyGroupDTO.updatedAt)
  };
  const studyGroup = await StudyGroupRepository.createStudyGroup(studyGroupData);
  return { status: 201, data: studyGroup };
};

export { getStudyGroupById, createStudyGroup };