import {
  CreateBookmarkDTO,
  UpdateBookmarkDTO,
  BookmarkDTO,
} from "../dto/bookmark";
import { APIError } from "../utils/error/errors";
import * as bookmarkRepository from "../repository/bookmarkRepository";

// Get all bookmarks for a user
export const getBookmarksByUserId = async (
  userId: number | string
): Promise<BookmarkDTO[]> => {
  try {
    const bookmarks = await bookmarkRepository.findAllByUserId(userId);

    return bookmarks.map((bookmark) => ({
      id: bookmark.id,
      userId: bookmark.user_id,
      title: bookmark.title,
      description: bookmark.description,
      reference: bookmark.reference,
      content: bookmark.content,
      category: bookmark.category,
      tags: bookmark.tags,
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
      title: bookmark.title,
      description: bookmark.description,
      reference: bookmark.reference,
      content: bookmark.content,
      category: bookmark.category,
      tags: bookmark.tags,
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
    const newBookmark = await bookmarkRepository.create({
      user_id:
        typeof bookmarkData.userId === "string"
          ? parseInt(bookmarkData.userId)
          : bookmarkData.userId,
      title: bookmarkData.title,
      description: bookmarkData.description,
      reference: bookmarkData.reference,
      content: bookmarkData.content,
      category: bookmarkData.category,
      tags: bookmarkData.tags,
    });

    return {
      id: newBookmark.id,
      userId: newBookmark.user_id,
      title: newBookmark.title,
      description: newBookmark.description,
      reference: newBookmark.reference,
      content: newBookmark.content,
      category: newBookmark.category,
      tags: newBookmark.tags,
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
      bookmarkData
    );

    if (affectedRows === 0 || updatedBookmarks.length === 0) {
      return null;
    }

    const bookmark = updatedBookmarks[0];
    return {
      id: bookmark.id,
      userId: bookmark.user_id,
      title: bookmark.title,
      description: bookmark.description,
      reference: bookmark.reference,
      content: bookmark.content,
      category: bookmark.category,
      tags: bookmark.tags,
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
