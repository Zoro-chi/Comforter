export interface Bookmark {
  id: number;
  userId: number;
  title: string;
  description?: string;
  reference?: string; // Bible verse reference
  content?: string; // The actual content being bookmarked
  category?: string; // e.g., "verse", "devotional", "prayer"
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateBookmarkData {
  title: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
}

export interface UpdateBookmarkData {
  title?: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
}

export type BookmarkCategory =
  | "verse"
  | "devotional"
  | "prayer"
  | "commentary"
  | "study"
  | "general";

export interface BookmarkSearchFilters {
  category?: BookmarkCategory;
  tags?: string[];
  searchTerm?: string;
}
