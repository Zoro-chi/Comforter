import ScriptureRepository from '../repository/scripture';
import { NotFoundError } from '../utils/error/errors';

const getScriptureById = async (scriptureId: string) => {
  const scripture = await ScriptureRepository.findScriptureById(scriptureId);
  if (!scripture) {
    throw new NotFoundError('Scripture not found');
  }
  return { status: 200, data: scripture };
};

const searchScriptures = async (query: string) => {
  const scriptures = await ScriptureRepository.searchScriptures(query);
  return { status: 200, data: scriptures };
};

export { getScriptureById, searchScriptures };