import { Router } from 'express';
import { getStudyGroupById, createStudyGroup } from '../service/studyGroupService';
import { StudyGroupDTO } from '../dto';

const studyGroupRouter = Router();


studyGroupRouter.get('/:id', async (req, res) => {
  const studyGroupId = req.params.id;
  const result = await getStudyGroupById(studyGroupId);
  res.status(result.status).json(result.data);
});


studyGroupRouter.post('/', async (req, res) => {
  const studyGroupDTO: StudyGroupDTO = req.body;
  const result = await createStudyGroup(studyGroupDTO);
  res.status(result.status).json(result.data);
});

export default studyGroupRouter;