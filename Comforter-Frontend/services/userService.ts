import AsyncStorage from "@react-native-async-storage/async-storage";
import { authApiService } from "./authApiService";

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

interface User {
  id: number;
  firebaseUid: string;
  email: string;
  name: string;
  themePreference: string;
  notificationsEnabled: boolean;
  verified: boolean;
  preferences?: object;
}

interface UpdatePreferencesData {
  themePreference?: string;
  notificationsEnabled?: boolean;
  preferences?: object;
}

class UserService {
  private async getAuthHeaders(): Promise<{ [key: string]: string }> {
    const user = await AsyncStorage.getItem("user");
    const userData = user ? JSON.parse(user) : null;

    // Try to get the token from the stored user data first
    let idToken = userData?.idToken;

    // If no token in user data, try to get it from Firebase Auth directly
    if (!idToken) {
      try {
        const { auth } = await import("../config/firebase");
        const currentUser = auth.currentUser;
        if (currentUser) {
          idToken = await currentUser.getIdToken();
          console.log("Got fresh Firebase ID token for API call");
        }
      } catch (error) {
        console.warn("Failed to get fresh Firebase token:", error);
      }
    }

    if (!idToken) {
      throw new Error("No authentication token found");
    }

    return {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    };
  }

  async getUserProfile(): Promise<User> {
    return authApiService.getUserProfile();
  }

  async updateUserPreferences(
    preferences: UpdatePreferencesData
  ): Promise<User> {
    return authApiService.updateUserPreferences(preferences);
  }

  async deleteAccount(): Promise<void> {
    return authApiService.deleteAccount();
  }

  async syncUserWithBackend(
    idToken: string,
    displayName?: string
  ): Promise<User> {
    const response = await fetch(`${BACKEND_URL}/api/auth/sync-user`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        displayName: displayName || "User",
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to sync user with backend");
    }

    const data = await response.json();
    return data.user;
  }

  async saveOnboardingData(onboardingData: {
    userProfile: object;
    spiritualPreferences: object;
    isAnonymous: boolean;
    authMethod?: string;
  }): Promise<User> {
    return authApiService.saveOnboardingData(onboardingData);
  }

  async refreshUserData(): Promise<User> {
    return authApiService.refreshUserData();
  }
}

export const userService = new UserService();
export type { User, UpdatePreferencesData };
