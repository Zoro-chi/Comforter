import { auth } from "@/config/firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

interface Bookmark {
  id: number;
  userId: number | string;
  title: string;
  description?: string;
  reference?: string; // Bible verse reference
  content?: string; // The actual content being bookmarked
  category?: string; // e.g., "verse", "devotional", "prayer"
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

interface CreateBookmarkData {
  title: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
}

interface UpdateBookmarkData {
  title?: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
}

class BookmarkService {
  private async getAuthHeaders(): Promise<{ [key: string]: string }> {
    const user = await AsyncStorage.getItem("user");
    const userData = user ? JSON.parse(user) : null;

    let idToken = userData?.idToken;

    if (!idToken) {
      try {
        const currentUser = auth.currentUser;
        if (currentUser) {
          idToken = await currentUser.getIdToken();
        }
      } catch (error) {
        console.warn("Failed to get fresh Firebase token:", error);
      }
    }

    // If no token, allow anonymous access (no Authorization header)
    if (!idToken) {
      return {
        "Content-Type": "application/json",
      };
    }

    return {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    };
  }

  private async getUserId(): Promise<number | string> {
    const user = await AsyncStorage.getItem("user");
    const userData = user ? JSON.parse(user) : null;

    // If no userData.id, fallback to 'anonymous'
    if (!userData?.id) {
      return "anonymous";
    }

    return userData.id;
  }

  /**
   * Get all bookmarks for the current user
   */
  async getUserBookmarks(): Promise<Bookmark[]> {
    const headers = await this.getAuthHeaders();
    const userId = await this.getUserId();

    const response = await fetch(
      `${BACKEND_URL}/api/bookmarks/users/${userId}`,
      {
        method: "GET",
        headers,
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch bookmarks");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Get a specific bookmark by ID
   */
  async getBookmarkById(bookmarkId: number): Promise<Bookmark> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/bookmarks/${bookmarkId}`, {
      method: "GET",
      headers,
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("Bookmark not found");
      }
      throw new Error("Failed to fetch bookmark");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Create a new bookmark
   */
  async createBookmark(bookmarkData: CreateBookmarkData): Promise<Bookmark> {
    const headers = await this.getAuthHeaders();
    const userId = await this.getUserId();

    const response = await fetch(`${BACKEND_URL}/api/bookmarks`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...bookmarkData,
        userId,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to create bookmark");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Update an existing bookmark
   */
  async updateBookmark(
    bookmarkId: number,
    bookmarkData: UpdateBookmarkData
  ): Promise<Bookmark> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/bookmarks/${bookmarkId}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(bookmarkData),
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("Bookmark not found");
      }
      throw new Error("Failed to update bookmark");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Delete a bookmark
   */
  async deleteBookmark(bookmarkId: number): Promise<void> {
    console.log("BookmarkService.deleteBookmark called with ID:", bookmarkId);
    const headers = await this.getAuthHeaders();
    console.log("Delete headers:", headers);
    console.log(
      "Making DELETE request to:",
      `${BACKEND_URL}/api/bookmarks/${bookmarkId}`
    );

    const response = await fetch(`${BACKEND_URL}/api/bookmarks/${bookmarkId}`, {
      method: "DELETE",
      headers,
    });

    console.log("Delete response status:", response.status);
    console.log("Delete response ok:", response.ok);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Delete response error:", errorText);
      if (response.status === 404) {
        throw new Error("Bookmark not found");
      }
      throw new Error("Failed to delete bookmark");
    }

    console.log("Bookmark delete API call successful");
  }

  /**
   * Search bookmarks by title, description, or tags
   */
  async searchBookmarks(query: string): Promise<Bookmark[]> {
    const bookmarks = await this.getUserBookmarks();

    const searchTerm = query.toLowerCase();
    return bookmarks.filter(
      (bookmark) =>
        bookmark.title.toLowerCase().includes(searchTerm) ||
        bookmark.description?.toLowerCase().includes(searchTerm) ||
        bookmark.reference?.toLowerCase().includes(searchTerm) ||
        bookmark.tags?.some((tag) => tag.toLowerCase().includes(searchTerm))
    );
  }

  /**
   * Get bookmarks by category
   */
  async getBookmarksByCategory(category: string): Promise<Bookmark[]> {
    const bookmarks = await this.getUserBookmarks();
    return bookmarks.filter((bookmark) => bookmark.category === category);
  }

  /**
   * Bookmark a Bible verse
   */
  async bookmarkVerse(
    reference: string,
    content: string,
    notes?: string
  ): Promise<Bookmark> {
    return this.createBookmark({
      title: reference,
      description: notes,
      reference,
      content,
      category: "verse",
    });
  }

  /**
   * Bookmark a devotional
   */
  async bookmarkDevotional(
    title: string,
    content: string,
    notes?: string
  ): Promise<Bookmark> {
    return this.createBookmark({
      title,
      description: notes,
      content,
      category: "devotional",
    });
  }

  /**
   * Bookmark a prayer
   */
  async bookmarkPrayer(
    title: string,
    content: string,
    notes?: string
  ): Promise<Bookmark> {
    return this.createBookmark({
      title,
      description: notes,
      content,
      category: "prayer",
    });
  }
}

export const bookmarkService = new BookmarkService();
export type { Bookmark, CreateBookmarkData, UpdateBookmarkData };
