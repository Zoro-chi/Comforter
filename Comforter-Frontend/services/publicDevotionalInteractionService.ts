// Service for handling public devotional interactions (likes, comments)
import { auth } from "@/config/firebase";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

export interface DevotionalStats {
  devotionalId: number;
  likes: number;
  comments: number;
}

export interface Comment {
  id: number;
  devotional_id: number;
  user_id: string;
  display_name: string;
  content: string;
  created_at: string;
}

export interface LikeResponse {
  liked: boolean;
  likes: number;
  comments: number;
}

class PublicDevotionalInteractionService {
  private async getAuthToken(): Promise<string | null> {
    try {
      const user = auth.currentUser;
      if (!user) {
        console.log("No current user found in auth");
        return null;
      }
      console.log("Getting token for user:", user.uid);
      const token = await user.getIdToken(true); // Force refresh
      console.log("Got token:", token ? "Token received" : "No token");
      return token;
    } catch (error) {
      console.error("Error getting auth token:", error);
      return null;
    }
  }

  private async makeAuthenticatedRequest(
    url: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const token = await this.getAuthToken();

    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (token) {
      (headers as any)["Authorization"] = `Bearer ${token}`;
      console.log("Making authenticated request to:", url);
    } else {
      console.log("No token available for request to:", url);
    }

    return fetch(url, {
      ...options,
      headers,
    });
  }

  async getDevotionalStats(
    devotionalId: string | number
  ): Promise<DevotionalStats> {
    const response = await fetch(
      `${API_BASE_URL}/api/devotionals/public/${devotionalId}/stats`
    );

    if (!response.ok) {
      throw new Error("Failed to fetch devotional stats");
    }

    return response.json();
  }

  async getLikeStatus(
    devotionalId: string | number
  ): Promise<{ liked: boolean }> {
    const user = auth.currentUser;
    const userId = user?.uid || "";

    const response = await fetch(
      `${API_BASE_URL}/api/devotionals/public/${devotionalId}/like-status?userId=${userId}`
    );

    if (!response.ok) {
      throw new Error("Failed to fetch like status");
    }

    return response.json();
  }

  async toggleLike(
    devotionalId: string | number,
    displayName?: string
  ): Promise<LikeResponse> {
    const user = auth.currentUser;
    if (!user) {
      throw new Error("Please sign in to like devotionals");
    }

    const finalDisplayName =
      displayName || user.displayName || `User ${user.uid.slice(0, 6)}`;

    const response = await fetch(
      `${API_BASE_URL}/api/devotionals/public/${devotionalId}/like`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.uid,
          displayName: finalDisplayName,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to toggle like");
    }

    return response.json();
  }

  async getComments(
    devotionalId: string | number,
    limit: number = 20,
    offset: number = 0
  ): Promise<{ comments: Comment[] }> {
    const response = await fetch(
      `${API_BASE_URL}/api/devotionals/public/${devotionalId}/comments?limit=${limit}&offset=${offset}`
    );

    if (!response.ok) {
      throw new Error("Failed to fetch comments");
    }

    return response.json();
  }

  async addComment(
    devotionalId: string | number,
    content: string,
    displayName?: string
  ): Promise<{ comment: Comment; commentsCount: number }> {
    const user = auth.currentUser;
    if (!user) {
      throw new Error("Please sign in to comment on devotionals");
    }

    const finalDisplayName =
      displayName || user.displayName || `User ${user.uid.slice(0, 6)}`;

    const response = await fetch(
      `${API_BASE_URL}/api/devotionals/public/${devotionalId}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.uid,
          displayName: finalDisplayName,
          content: content,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to add comment");
    }

    return response.json();
  }

  async deleteComment(
    devotionalId: string | number,
    commentId: number
  ): Promise<{ message: string; likes: number; comments: number }> {
    const user = auth.currentUser;
    if (!user) {
      throw new Error("Please sign in to delete comments");
    }

    console.log("Service: Deleting comment", commentId, "for user", user.uid);

    const response = await fetch(
      `${API_BASE_URL}/api/devotionals/public/${devotionalId}/comments/${commentId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.uid,
        }),
      }
    );

    console.log("Service: Delete response status:", response.status);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.log("Service: Delete error:", errorData);
      throw new Error(errorData.error || "Failed to delete comment");
    }

    const result = await response.json();
    console.log("Service: Delete success:", result);
    return result;
  }

  async isUserAuthenticated(): Promise<boolean> {
    try {
      const user = auth.currentUser;
      if (!user) return false;

      // Try to get a fresh token to verify auth is valid
      await user.getIdToken(true);
      return true;
    } catch (error) {
      console.error("Auth verification failed:", error);
      return false;
    }
  }

  // Get current user info
  getCurrentUser() {
    return auth.currentUser;
  }
}

export const publicDevotionalInteractionService =
  new PublicDevotionalInteractionService();
