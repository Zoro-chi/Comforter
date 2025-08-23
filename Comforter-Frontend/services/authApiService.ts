import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "@/config/firebase";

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

interface UpdateUserPreferences {
  themePreference?: string;
  notificationsEnabled?: boolean;
  preferences?: object;
}

class AuthApiService {
  private async getAuthHeaders(): Promise<{ [key: string]: string }> {
    // Always get a fresh token from Firebase Auth to avoid expiration issues
    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        // getIdToken() automatically refreshes the token if it's expired
        const idToken = await currentUser.getIdToken(true); // Force refresh
        console.log("Got fresh Firebase ID token for API call");

        return {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        };
      }
    } catch (error) {
      console.warn("Failed to get fresh Firebase token:", error);
    }

    // Fallback: try to get cached token if Firebase Auth fails
    const user = await AsyncStorage.getItem("user");
    const userData = user ? JSON.parse(user) : null;
    const cachedToken = userData?.idToken;

    if (cachedToken) {
      console.log("Using cached Firebase token as fallback");
      return {
        Authorization: `Bearer ${cachedToken}`,
        "Content-Type": "application/json",
      };
    }

    throw new Error("No authentication token found");
  }

  /**
   * Sync user from Firebase to backend database
   */
  async syncUserWithBackend(displayName?: string): Promise<User> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/auth/sync-user`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        displayName: displayName || "User",
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Failed to sync user: ${response.status} ${errorBody}`);
    }

    const data = await response.json();
    return data.user;
  }

  /**
   * Get user profile from backend
   */
  async getUserProfile(): Promise<User> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/auth/profile`, {
      method: "GET",
      headers,
    });

    if (!response.ok) {
      throw new Error("Failed to fetch user profile");
    }

    const data = await response.json();
    return data.user;
  }

  /**
   * Update user preferences in backend
   */
  async updateUserPreferences(
    preferences: UpdateUserPreferences
  ): Promise<User> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/auth/preferences`, {
      method: "PUT",
      headers,
      body: JSON.stringify(preferences),
    });

    if (!response.ok) {
      throw new Error("Failed to update user preferences");
    }

    const data = await response.json();
    return data.user;
  }

  /**
   * Save onboarding data as user preferences
   */
  async saveOnboardingData(onboardingData: {
    userProfile: object;
    spiritualPreferences: object;
    isAnonymous: boolean;
    authMethod?: string;
  }): Promise<User> {
    const preferencesData = {
      preferences: {
        ...onboardingData,
        onboardingCompleted: true,
        onboardingCompletedAt: new Date().toISOString(),
      },
    };

    return this.updateUserPreferences(preferencesData);
  }

  /**
   * Delete user account from backend
   */
  async deleteAccount(): Promise<void> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/auth/account`, {
      method: "DELETE",
      headers,
    });

    if (!response.ok) {
      throw new Error("Failed to delete account");
    }
  }

  /**
   * Refresh user data from backend and update local storage
   */
  async refreshUserData(): Promise<User> {
    try {
      const user = await this.getUserProfile();

      // Get current token and update storage with fresh user data
      const currentUser = auth.currentUser;
      if (currentUser) {
        const idToken = await currentUser.getIdToken();
        const userWithToken = { ...user, idToken };
        await AsyncStorage.setItem("user", JSON.stringify(userWithToken));
      }

      return user;
    } catch (error) {
      console.error("Failed to refresh user data:", error);
      throw error;
    }
  }

  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    try {
      const headers = await this.getAuthHeaders();
      return !!headers.Authorization;
    } catch {
      return false;
    }
  }
}

export const authApiService = new AuthApiService();
export type { User, UpdateUserPreferences };
