import UserRepository from '../repository/user';
import { UserProfileDTO } from '../dto';
import { NotFoundError } from '../utils/error/errors';

const getUserProfile = async (userId: string) => {
  const user = await UserRepository.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return { status: 200, data: user };
};

const updateUserProfile = async (userId: string, updateData: Partial<UserProfileDTO>) => {
  const user = await UserRepository.updateUser(userId, updateData);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return { status: 200, data: user };
};

export { getUserProfile, updateUserProfile };