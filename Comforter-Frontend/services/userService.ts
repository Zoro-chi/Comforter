import AsyncStorage from "@react-native-async-storage/async-storage";
import { authApiService } from "./authApiService";
import { userDataSyncService } from "./userDataSyncService";

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

interface User {
  id: number;
  firebaseUid: string;
  email: string | null;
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
    console.log(
      "UserService: Updating user preferences with comprehensive sync"
    );

    try {
      // Save using comprehensive sync service for local storage
      if (preferences.preferences) {
        const prefs = preferences.preferences as any;

        // Save different types of preferences
        if (prefs.userProfile) {
          await userDataSyncService.saveUserProfile(prefs.userProfile);
        }

        if (prefs.spiritualPreferences) {
          await userDataSyncService.saveSpiritualPreferences(
            prefs.spiritualPreferences
          );
        }

        if (prefs.userPreferences) {
          await userDataSyncService.saveUserPreferences(prefs.userPreferences);
        }
      }

      // Save general app preferences
      const appPrefs = {
        themePreference: preferences.themePreference,
        notificationsEnabled: preferences.notificationsEnabled,
      };
      await userDataSyncService.saveUserPreferences(appPrefs);

      // Update backend via API for authenticated users
      return authApiService.updateUserPreferences(preferences);
    } catch (error) {
      console.error("UserService: Failed to update user preferences:", error);
      throw error;
    }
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
    console.log("UserService: Saving onboarding data with comprehensive sync");

    try {
      // Convert to comprehensive sync service format with proper types
      const comprehensiveData = {
        userProfile: {
          ...onboardingData.userProfile,
          isAnonymous: onboardingData.isAnonymous,
          authMethod: onboardingData.authMethod as
            | "email"
            | "google"
            | "facebook"
            | "instagram"
            | "anonymous"
            | undefined,
        },
        spiritualPreferences: onboardingData.spiritualPreferences as any,
        isAnonymous: onboardingData.isAnonymous,
        authMethod: onboardingData.authMethod,
      };

      // Save using comprehensive sync service for local storage
      await userDataSyncService.saveOnboardingData(comprehensiveData);

      // For authenticated users, also update backend via API
      if (!onboardingData.isAnonymous) {
        return authApiService.saveOnboardingData(onboardingData);
      }

      // For anonymous users, return a mock user object
      return {
        id: 0,
        firebaseUid: "",
        email: "",
        name:
          onboardingData.userProfile.nickname ||
          onboardingData.userProfile.name ||
          "Anonymous",
        themePreference: "light",
        notificationsEnabled: true,
        verified: false,
        preferences: onboardingData,
      };
    } catch (error) {
      console.error("UserService: Failed to save onboarding data:", error);
      throw error;
    }
  }

  async refreshUserData(): Promise<User> {
    return authApiService.refreshUserData();
  }
}

export const userService = new UserService();
export type { User, UpdatePreferencesData };
