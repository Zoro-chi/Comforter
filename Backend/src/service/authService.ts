import { findUserById, updateUser } from "../repository/user";
import User from "../db/pg/models/user";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import * as admin from "firebase-admin";

// Load environment variables from .env file
dotenv.config();

// Interface for user data from Firebase
interface FirebaseUserData {
  firebaseUid: string;
  email: string;
  name: string;
  emailVerified?: boolean;
}

// Create or sync user with Firebase data
export const syncUserWithFirebase = async (userData: FirebaseUserData) => {
  try {
    // Check if user exists in PostgreSQL
    let user = await User.findOne({
      where: { firebaseUid: userData.firebaseUid },
    });

    if (!user) {
      // Create new user in PostgreSQL
      user = await User.create({
        firebaseUid: userData.firebaseUid,
        email: userData.email,
        name: userData.name,
        verified: userData.emailVerified || false,
      });
    } else {
      // Update existing user data if needed
      await user.update({
        email: userData.email,
        name: userData.name,
        verified: userData.emailVerified || user.verified,
      });
    }

    // Remove sensitive information and return user data
    return {
      id: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      name: user.name,
      themePreference: user.themePreference,
      notificationsEnabled: user.notificationsEnabled,
      verified: user.verified,
      preferences: user.preferences,
    };
  } catch (error) {
    console.error("Error syncing user with Firebase:", error);
    throw new Error("Failed to sync user data");
  }
};

// Get user profile by Firebase UID
export const getUserByFirebaseUid = async (firebaseUid: string) => {
  try {
    const user = await User.findOne({
      where: { firebaseUid },
    });

    if (!user) {
      throw new Error("User not found");
    }

    return {
      id: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      name: user.name,
      themePreference: user.themePreference,
      notificationsEnabled: user.notificationsEnabled,
      verified: user.verified,
      preferences: user.preferences,
    };
  } catch (error) {
    console.error("Error getting user by Firebase UID:", error);
    throw error;
  }
};

// Update user preferences
export const updateUserPreferences = async (
  firebaseUid: string,
  preferencesData: {
    themePreference?: string;
    notificationsEnabled?: boolean;
    preferences?: object;
  }
) => {
  try {
    const user = await User.findOne({
      where: { firebaseUid },
    });

    if (!user) {
      throw new Error("User not found");
    }

    await user.update({
      ...(preferencesData.themePreference && {
        themePreference: preferencesData.themePreference,
      }),
      ...(typeof preferencesData.notificationsEnabled === "boolean" && {
        notificationsEnabled: preferencesData.notificationsEnabled,
      }),
      ...(preferencesData.preferences && {
        preferences: preferencesData.preferences,
      }),
    });

    return {
      id: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      name: user.name,
      themePreference: user.themePreference,
      notificationsEnabled: user.notificationsEnabled,
      verified: user.verified,
      preferences: user.preferences,
    };
  } catch (error) {
    console.error("Error updating user preferences:", error);
    throw error;
  }
};

// Delete user account
export const deleteUserAccount = async (firebaseUid: string) => {
  try {
    const user = await User.findOne({
      where: { firebaseUid },
    });

    if (!user) {
      throw new Error("User not found");
    }

    await user.destroy();

    // Optionally, you might also want to delete the user from Firebase
    // This requires careful consideration of your app's requirements
    // await admin.auth().deleteUser(firebaseUid);

    return { message: "User account deleted successfully" };
  } catch (error) {
    console.error("Error deleting user account:", error);
    throw error;
  }
};

// Verify Firebase ID token (utility function)
export const verifyFirebaseToken = async (idToken: string) => {
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return {
      uid: decodedToken.uid,
      email: decodedToken.email,
      emailVerified: decodedToken.email_verified,
    };
  } catch (error) {
    console.error("Error verifying Firebase token:", error);
    throw new Error("Invalid or expired token");
  }
};
