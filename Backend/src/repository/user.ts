import User from '../db/pg/models/user';
import { UserDTO } from '../dto';

export const createUser = async (userData: UserDTO) => {
  return await User.create(userData);
};

export const findUserByEmail = async (email: string) => {
  return await User.findOne({ where: { email } });
};

export const verifyUserByEmail = async (email: string, code: string) => {
  const user = await User.findOne({ where: { email, verificationCode: code } });
  if (user) {
    user.verified = true;
    await user.save();
  }
  return user;
};

export const findUserById = async (userId: number) => {
  return await User.findByPk(userId);
};

export const updateUser = async (userId: number, userData: UserDTO) => {
  const user = await User.findByPk(userId);
  if (user) {
    await user.update(userData);
  }
  return user;
};

export const findUserPreferences = async (userId: number) => {
  const user = await User.findByPk(userId);
  return user ? user.preferences : null;
};

export const updateUserPreferences = async (userId: number, preferencesData: UserDTO) => {
  const user = await User.findByPk(userId);
  if (user) {
    user.preferences = preferencesData.preferences ?? [];
    await user.save();
  }
  return user ? user.preferences : null;
};

export const findUserPrayers = async (userId: number) => {
  const user = await User.findByPk(userId);
  return user ? user.prayers : [];
};

export const findUserStudyGroups = async (userId: number) => {
  const user = await User.findByPk(userId);
  return user ? user.studyGroups : [];
};