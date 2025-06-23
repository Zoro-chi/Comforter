import User from "../db/pg/models/user";
import { FirebaseUserDTO, UserPreferencesDTO } from "../dto/firebaseUser";

// Create user with Firebase data
export const createUser = async (userData: {
  firebaseUid: string;
  email: string;
  name: string;
  verified?: boolean;
  themePreference?: string;
  notificationsEnabled?: boolean;
  preferences?: object;
  prayers?: object[];
  studyGroups?: object[];
}) => {
  return await User.create(userData);
};

export const findUserByEmail = async (email: string) => {
  return await User.findOne({ where: { email } });
};

// Find user by Firebase UID
export const findUserByFirebaseUid = async (firebaseUid: string) => {
  return await User.findOne({ where: { firebaseUid } });
};

export const findUserById = async (userId: number) => {
  return await User.findByPk(userId);
};

// Update user with Firebase-compatible data
export const updateUser = async (
  userId: number,
  userData: {
    email?: string;
    name?: string;
    verified?: boolean;
    themePreference?: string;
    notificationsEnabled?: boolean;
    preferences?: object;
    prayers?: object[];
    studyGroups?: object[];
  }
) => {
  const user = await User.findByPk(userId);
  if (user) {
    await user.update(userData);
  }
  return user;
};

// Update user by Firebase UID
export const updateUserByFirebaseUid = async (
  firebaseUid: string,
  userData: {
    email?: string;
    name?: string;
    verified?: boolean;
    themePreference?: string;
    notificationsEnabled?: boolean;
    preferences?: object;
    prayers?: object[];
    studyGroups?: object[];
  }
) => {
  const user = await User.findOne({ where: { firebaseUid } });
  if (user) {
    await user.update(userData);
  }
  return user;
};

export const findUserPreferences = async (userId: number) => {
  const user = await User.findByPk(userId);
  return user ? user.preferences : null;
};

export const updateUserPreferences = async (
  userId: number,
  preferencesData: UserPreferencesDTO
) => {
  const user = await User.findByPk(userId);
  if (user) {
    user.preferences = preferencesData.preferences || user.preferences;
    if (preferencesData.themePreference) {
      user.themePreference = preferencesData.themePreference;
    }
    if (typeof preferencesData.notificationsEnabled === "boolean") {
      user.notificationsEnabled = preferencesData.notificationsEnabled;
    }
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

// Update user preferences by Firebase UID
export const updateUserPreferencesByFirebaseUid = async (
  firebaseUid: string,
  preferencesData: UserPreferencesDTO
) => {
  const user = await User.findOne({ where: { firebaseUid } });
  if (user) {
    user.preferences = preferencesData.preferences || user.preferences;
    if (preferencesData.themePreference) {
      user.themePreference = preferencesData.themePreference;
    }
    if (typeof preferencesData.notificationsEnabled === "boolean") {
      user.notificationsEnabled = preferencesData.notificationsEnabled;
    }
    await user.save();
  }
  return user;
};

// Delete user by Firebase UID
export const deleteUserByFirebaseUid = async (firebaseUid: string) => {
  const user = await User.findOne({ where: { firebaseUid } });
  if (user) {
    await user.destroy();
    return true;
  }
  return false;
};

// Find user prayers by Firebase UID
export const findUserPrayersByFirebaseUid = async (firebaseUid: string) => {
  const user = await User.findOne({ where: { firebaseUid } });
  return user ? user.prayers : [];
};

// Find user study groups by Firebase UID
export const findUserStudyGroupsByFirebaseUid = async (firebaseUid: string) => {
  const user = await User.findOne({ where: { firebaseUid } });
  return user ? user.studyGroups : [];
};
