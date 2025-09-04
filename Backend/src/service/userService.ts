import {
  findUserById,
  findUserByFirebaseUid,
  findUserByEmail,
} from "../repository/user";
import { UserDTO, UserProfileUpdateDTO } from "../dto";

export const getUserProfile = async (userId: number) => {
  const user = await findUserById(userId);
  if (!user) {
    throw new Error("User not found");
  }
  return { status: 200, data: user };
};

export const getUserProfileByFirebaseUid = async (firebaseUid: string) => {
  const user = await findUserByFirebaseUid(firebaseUid);
  if (!user) {
    throw new Error("User not found");
  }
  return { status: 200, data: user };
};

export const updateUserProfile = async (
  userId: number,
  userData: UserProfileUpdateDTO
) => {
  const user = await findUserById(userId);
  if (!user) {
    throw new Error("User not found");
  }

  // If email is being updated, check if it's already in use by another user
  if (userData.email && userData.email !== user.email) {
    const existingUser = await findUserByEmail(userData.email);
    if (existingUser && existingUser.id !== userId) {
      throw new Error("Email is already in use");
    }
  }

  // If name is being updated, also update the preferences.userProfile.name to keep them in sync
  if (userData.name && user.preferences) {
    const currentPrefs = user.preferences as any;
    if (currentPrefs.userProfile) {
      // Update the main user fields first
      await user.update(userData);

      // Then update the nested JSON field using Sequelize's JSONB update method
      await user.update({
        preferences: {
          ...currentPrefs,
          userProfile: {
            ...currentPrefs.userProfile,
            name: userData.name,
          },
        },
      });

      // Force reload to ensure we get the updated data
      await user.reload();
    } else {
      await user.update(userData);
    }
  } else {
    await user.update(userData);
  }
  return { status: 200, data: user };
};

export const checkEmailExists = async (
  email: string,
  excludeUserId?: number
) => {
  const user = await findUserByEmail(email);
  if (!user) return { exists: false };

  if (excludeUserId && user.id === excludeUserId) {
    return { exists: false }; // Same user, so it's allowed
  }

  return { exists: true, user };
};

export const getUserPreferences = async (userId: number) => {
  const user = await findUserById(userId);
  if (!user) {
    throw new Error("User not found");
  }
  return { status: 200, data: user.preferences };
};
