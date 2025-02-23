import Preference from '../db/pg/models/preference';

export const findPreferencesByUserId = async (userId: number) => {
  return await Preference.findAll({ where: { userId } });
};

export const updatePreferences = async (userId: number, preferences: object) => {
  const [updated] = await Preference.update({ preferences }, { where: { userId } });
  if (updated) {
    return await findPreferencesByUserId(userId); // Fetch and return the updated preferences
  }
  throw new Error('Preferences not found');
};