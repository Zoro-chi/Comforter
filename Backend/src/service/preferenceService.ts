import { findPreferencesByUserId, updatePreferences } from '../repository/preference';

export const getUserPreferences = async (userId: number) => {
  return await findPreferencesByUserId(userId);
};

export const updateUserPreferences = async (userId: number, preferences: object) => {
  return await updatePreferences(userId, preferences);
};