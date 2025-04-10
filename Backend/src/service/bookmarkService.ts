import {
  CreateBookmarkDTO,
  UpdateBookmarkDTO,
  BookmarkDTO,
} from "../dto/bookmark";
import { APIError } from "../utils/error/errors";
import * as bookmarkRepository from "../repository/bookmarkRepository";

// Get all bookmarks for a user
export const getBookmarksByUserId = async (
  userId: number
): Promise<BookmarkDTO[]> => {
  try {
    const bookmarks = await bookmarkRepository.findAllByUserId(userId);

    return bookmarks.map((bookmark) => ({
      id: bookmark.id,
      userId: bookmark.user_id,
      verseId: bookmark.verse_id?.toString() || undefined,
      chapterId: bookmark.chapter_id?.toString() || undefined,
      name: bookmark.name,
      createdAt: bookmark.created_at.toISOString(),
      updatedAt: bookmark.updated_at.toISOString(),
    }));
  } catch (error) {
    throw new APIError(
      `Failed to fetch bookmarks: ${(error as Error).message}`
    );
  }
};

// Get a specific bookmark by ID
export const getBookmarkById = async (
  id: number
): Promise<BookmarkDTO | null> => {
  try {
    const bookmark = await bookmarkRepository.findById(id);

    if (!bookmark) {
      return null;
    }

    return {
      id: bookmark.id,
      userId: bookmark.user_id,
      verseId: bookmark.verse_id?.toString() || undefined,
      chapterId: bookmark.chapter_id?.toString() || undefined,
      name: bookmark.name,
      createdAt: bookmark.created_at.toISOString(),
      updatedAt: bookmark.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(`Failed to fetch bookmark: ${(error as Error).message}`);
  }
};

// Create a new bookmark
export const createBookmark = async (
  bookmarkData: CreateBookmarkDTO
): Promise<BookmarkDTO> => {
  try {
    // Validate that at least one of verseId or chapterId is provided
    if (!bookmarkData.verseId && !bookmarkData.chapterId) {
      throw new APIError("Either verseId or chapterId must be provided");
    }

    // Check if the user already has a bookmark for this verse or chapter
    const existingBookmark = await bookmarkRepository.findByUserVerseAndChapter(
      bookmarkData.userId,
      bookmarkData.verseId ? parseInt(bookmarkData.verseId) : undefined,
      bookmarkData.chapterId ? parseInt(bookmarkData.chapterId) : undefined
    );

    if (existingBookmark) {
      throw new APIError("A bookmark already exists for this content");
    }

    const newBookmark = await bookmarkRepository.create({
      user_id: bookmarkData.userId,
      verse_id: bookmarkData.verseId ? parseInt(bookmarkData.verseId) : null,
      chapter_id: bookmarkData.chapterId
        ? parseInt(bookmarkData.chapterId)
        : null,
      name: bookmarkData.name,
    });

    return {
      id: newBookmark.id,
      userId: newBookmark.user_id,
      verseId: newBookmark.verse_id?.toString() || undefined,
      chapterId: newBookmark.chapter_id?.toString() || undefined,
      name: newBookmark.name,
      createdAt: newBookmark.created_at.toISOString(),
      updatedAt: newBookmark.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(
      `Failed to create bookmark: ${(error as Error).message}`
    );
  }
};

// Update a bookmark
export const updateBookmark = async (
  id: number,
  bookmarkData: UpdateBookmarkDTO
): Promise<BookmarkDTO | null> => {
  try {
    const [affectedRows, updatedBookmarks] = await bookmarkRepository.update(
      id,
      {
        name: bookmarkData.name,
      }
    );

    if (affectedRows === 0 || updatedBookmarks.length === 0) {
      return null;
    }

    const bookmark = updatedBookmarks[0];
    return {
      id: bookmark.id,
      userId: bookmark.user_id,
      verseId: bookmark.verse_id?.toString() || undefined,
      chapterId: bookmark.chapter_id?.toString() || undefined,
      name: bookmark.name,
      createdAt: bookmark.created_at.toISOString(),
      updatedAt: bookmark.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(
      `Failed to update bookmark: ${(error as Error).message}`
    );
  }
};

// Delete a bookmark
export const deleteBookmark = async (id: number): Promise<boolean> => {
  try {
    const rowsDeleted = await bookmarkRepository.remove(id);
    return rowsDeleted > 0;
  } catch (error) {
    throw new APIError(
      `Failed to delete bookmark: ${(error as Error).message}`
    );
  }
};
