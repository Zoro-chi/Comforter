import { findUserById, findUserByFirebaseUid } from "../repository/user";
import { UserDTO } from "../dto";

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

export const updateUserProfile = async (userId: number, userData: UserDTO) => {
  const user = await findUserById(userId);
  if (!user) {
    throw new Error("User not found");
  }

  await user.update(userData);
  return { status: 200, data: user };
};

export const getUserPreferences = async (userId: number) => {
  const user = await findUserById(userId);
  if (!user) {
    throw new Error("User not found");
  }
  return { status: 200, data: user.preferences };
};
