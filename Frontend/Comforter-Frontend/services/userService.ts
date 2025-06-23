import AsyncStorage from "@react-native-async-storage/async-storage";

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

    if (!userData?.idToken) {
      throw new Error("No authentication token found");
    }

    return {
      Authorization: `Bearer ${userData.idToken}`,
      "Content-Type": "application/json",
    };
  }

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

  async updateUserPreferences(
    preferences: UpdatePreferencesData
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
}

export const userService = new UserService();
export type { User, UpdatePreferencesData };
