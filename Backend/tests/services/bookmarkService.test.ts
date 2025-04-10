import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import * as bookmarkRepository from "../../src/repository/bookmarkRepository";
import * as bookmarkService from "../../src/service/bookmarkService";
import { APIError } from "../../src/utils/error/errors";

// Mock the bookmark repository
jest.mock("../../src/repository/bookmarkRepository");

// Define proper types for mocked functions
const mockedFindAllByUserId =
  bookmarkRepository.findAllByUserId as jest.MockedFunction<
    typeof bookmarkRepository.findAllByUserId
  >;
const mockedFindById = bookmarkRepository.findById as jest.MockedFunction<
  typeof bookmarkRepository.findById
>;
const mockedCreate = bookmarkRepository.create as jest.MockedFunction<
  typeof bookmarkRepository.create
>;
const mockedUpdate = bookmarkRepository.update as jest.MockedFunction<
  typeof bookmarkRepository.update
>;
const mockedRemove = bookmarkRepository.remove as jest.MockedFunction<
  typeof bookmarkRepository.remove
>;
const mockedFindByUserVerseAndChapter =
  bookmarkRepository.findByUserVerseAndChapter as jest.MockedFunction<
    typeof bookmarkRepository.findByUserVerseAndChapter
  >;

describe("Bookmark Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getBookmarksByUserId", () => {
    it("should return all bookmarks for a user", async () => {
      // Mock data
      const userId = 1;
      const mockBookmarks = [
        {
          id: 1,
          user_id: userId,
          verse_id: 123,
          chapter_id: null,
          name: "My favorite verse",
          created_at: new Date("2023-01-01"),
          updated_at: new Date("2023-01-01"),
        },
        {
          id: 2,
          user_id: userId,
          verse_id: null,
          chapter_id: 456,
          name: "Study chapter",
          created_at: new Date("2023-01-02"),
          updated_at: new Date("2023-01-02"),
        },
      ];

      // Mock implementation
      mockedFindAllByUserId.mockResolvedValue(mockBookmarks as any);

      // Test
      const result = await bookmarkService.getBookmarksByUserId(userId);

      // Assertions
      expect(mockedFindAllByUserId).toHaveBeenCalledWith(userId);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: 1,
        userId: userId,
        verseId: "123",
        chapterId: undefined,
        name: "My favorite verse",
        createdAt: mockBookmarks[0].created_at.toISOString(),
        updatedAt: mockBookmarks[0].updated_at.toISOString(),
      });
      expect(result[1]).toEqual({
        id: 2,
        userId: userId,
        verseId: undefined,
        chapterId: "456",
        name: "Study chapter",
        createdAt: mockBookmarks[1].created_at.toISOString(),
        updatedAt: mockBookmarks[1].updated_at.toISOString(),
      });
    });

    it("should handle errors", async () => {
      // Mock implementation
      mockedFindAllByUserId.mockRejectedValue(new Error("Database error"));

      // Test & Assertion
      await expect(bookmarkService.getBookmarksByUserId(1)).rejects.toThrow(
        APIError
      );
    });
  });

  describe("getBookmarkById", () => {
    it("should return a specific bookmark", async () => {
      // Mock data
      const bookmarkId = 1;
      const mockBookmark = {
        id: bookmarkId,
        user_id: 1,
        verse_id: 123,
        chapter_id: null,
        name: "My favorite verse",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementation
      mockedFindById.mockResolvedValue(mockBookmark as any);

      // Test
      const result = await bookmarkService.getBookmarkById(bookmarkId);

      // Assertions
      expect(mockedFindById).toHaveBeenCalledWith(bookmarkId);
      expect(result).toEqual({
        id: bookmarkId,
        userId: 1,
        verseId: "123",
        chapterId: undefined,
        name: "My favorite verse",
        createdAt: mockBookmark.created_at.toISOString(),
        updatedAt: mockBookmark.updated_at.toISOString(),
      });
    });

    it("should return null if bookmark not found", async () => {
      // Mock implementation
      mockedFindById.mockResolvedValue(null);

      // Test
      const result = await bookmarkService.getBookmarkById(999);

      // Assertions
      expect(mockedFindById).toHaveBeenCalledWith(999);
      expect(result).toBeNull();
    });
  });

  describe("createBookmark", () => {
    it("should create a verse bookmark", async () => {
      // Mock data
      const bookmarkData = {
        userId: 1,
        verseId: "123",
        name: "My favorite verse",
      };
      const mockCreatedBookmark = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        chapter_id: null,
        name: "My favorite verse",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementations
      mockedFindByUserVerseAndChapter.mockResolvedValue(null);
      mockedCreate.mockResolvedValue(mockCreatedBookmark as any);

      // Test
      const result = await bookmarkService.createBookmark(bookmarkData);

      // Assertions
      expect(mockedFindByUserVerseAndChapter).toHaveBeenCalledWith(
        1,
        123,
        undefined
      );
      expect(mockedCreate).toHaveBeenCalledWith({
        user_id: 1,
        verse_id: 123,
        chapter_id: null,
        name: "My favorite verse",
      });
      expect(result).toEqual({
        id: 1,
        userId: 1,
        verseId: "123",
        chapterId: undefined,
        name: "My favorite verse",
        createdAt: mockCreatedBookmark.created_at.toISOString(),
        updatedAt: mockCreatedBookmark.updated_at.toISOString(),
      });
    });

    it("should throw error if neither verseId nor chapterId is provided", async () => {
      // Mock data
      const bookmarkData = {
        userId: 1,
        name: "Invalid bookmark",
      };

      // Test & Assertion
      await expect(
        bookmarkService.createBookmark(bookmarkData as any)
      ).rejects.toThrow("Either verseId or chapterId must be provided");
    });

    it("should throw error if bookmark already exists", async () => {
      // Mock data
      const bookmarkData = {
        userId: 1,
        verseId: "123",
        name: "My favorite verse",
      };
      const existingBookmark = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        chapter_id: null,
        name: "Existing bookmark",
      };

      // Mock implementation
      mockedFindByUserVerseAndChapter.mockResolvedValue(
        existingBookmark as any
      );

      // Test & Assertion
      await expect(
        bookmarkService.createBookmark(bookmarkData)
      ).rejects.toThrow("A bookmark already exists for this content");
    });
  });

  describe("updateBookmark", () => {
    it("should update a bookmark", async () => {
      // Mock data
      const bookmarkId = 1;
      const bookmarkData = {
        name: "Updated bookmark name",
      };
      const updatedBookmark = {
        id: bookmarkId,
        user_id: 1,
        verse_id: 123,
        chapter_id: null,
        name: "Updated bookmark name",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementation
      mockedUpdate.mockResolvedValue([1, [updatedBookmark]] as any);

      // Test
      const result = await bookmarkService.updateBookmark(
        bookmarkId,
        bookmarkData
      );

      // Assertions
      expect(mockedUpdate).toHaveBeenCalledWith(bookmarkId, {
        name: "Updated bookmark name",
      });
      expect(result).toEqual({
        id: bookmarkId,
        userId: 1,
        verseId: "123",
        chapterId: undefined,
        name: "Updated bookmark name",
        createdAt: updatedBookmark.created_at.toISOString(),
        updatedAt: updatedBookmark.updated_at.toISOString(),
      });
    });

    it("should return null if bookmark not found", async () => {
      // Mock implementation
      mockedUpdate.mockResolvedValue([0, []] as any);

      // Test
      const result = await bookmarkService.updateBookmark(999, {
        name: "Updated name",
      });

      // Assertions
      expect(mockedUpdate).toHaveBeenCalledWith(999, { name: "Updated name" });
      expect(result).toBeNull();
    });
  });

  describe("deleteBookmark", () => {
    it("should delete a bookmark", async () => {
      // Mock implementation
      mockedRemove.mockResolvedValue(1);

      // Test
      const result = await bookmarkService.deleteBookmark(1);

      // Assertions
      expect(mockedRemove).toHaveBeenCalledWith(1);
      expect(result).toBe(true);
    });

    it("should return false if bookmark not found", async () => {
      // Mock implementation
      mockedRemove.mockResolvedValue(0);

      // Test
      const result = await bookmarkService.deleteBookmark(999);

      // Assertions
      expect(mockedRemove).toHaveBeenCalledWith(999);
      expect(result).toBe(false);
    });
  });
});
