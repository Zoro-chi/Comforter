import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import * as bibleRepository from "../../src/repository/bibleRepository";
import * as bibleService from "../../src/service/bibleService";
import { APIError } from "../../src/utils/error/errors";

// Mock the bible repository
jest.mock("../../src/repository/bibleRepository");

// Define proper types for mocked functions
const mockedFetchTranslations =
  bibleRepository.fetchTranslations as jest.MockedFunction<
    typeof bibleRepository.fetchTranslations
  >;
const mockedFetchAllBooks =
  bibleRepository.fetchAllBooks as jest.MockedFunction<
    typeof bibleRepository.fetchAllBooks
  >;
const mockedFetchBookByName =
  bibleRepository.fetchBookByName as jest.MockedFunction<
    typeof bibleRepository.fetchBookByName
  >;
const mockedFetchChaptersByBookName =
  bibleRepository.fetchChaptersByBookName as jest.MockedFunction<
    typeof bibleRepository.fetchChaptersByBookName
  >;
const mockedFetchChapterByBookNameAndNumber =
  bibleRepository.fetchChapterByBookNameAndNumber as jest.MockedFunction<
    typeof bibleRepository.fetchChapterByBookNameAndNumber
  >;
const mockedFetchVersesByBookNameAndChapter =
  bibleRepository.fetchVersesByBookNameAndChapter as jest.MockedFunction<
    typeof bibleRepository.fetchVersesByBookNameAndChapter
  >;
const mockedFetchVerseByBookNameChapterAndVerse =
  bibleRepository.fetchVerseByBookNameChapterAndVerse as jest.MockedFunction<
    typeof bibleRepository.fetchVerseByBookNameChapterAndVerse
  >;
const mockedSearchBible = bibleRepository.searchBible as jest.MockedFunction<
  typeof bibleRepository.searchBible
>;

describe("Bible Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("fetchTranslations", () => {
    it("should return available translations", async () => {
      // Mock data
      const mockTranslations = [
        {
          id: "1",
          code: "KJV",
          name: "King James Version",
          description: "The King James Version",
          license: "Public Domain",
        },
      ];

      // Mock implementation
      mockedFetchTranslations.mockResolvedValue(mockTranslations);

      // Test
      const result = await bibleService.fetchTranslations();

      // Assertions
      expect(mockedFetchTranslations).toHaveBeenCalled();
      expect(result).toEqual(mockTranslations);
    });

    it("should handle errors", async () => {
      // Mock implementation
      mockedFetchTranslations.mockRejectedValue(new Error("Database error"));

      // Test & Assertion
      await expect(bibleService.fetchTranslations()).rejects.toThrow(Error);
    });
  });

  describe("fetchAllBooks", () => {
    it("should return all books for a translation", async () => {
      // Mock data
      const translation = "KJV";
      const mockBooks = [
        { id: "1", name: "Genesis", abbreviation: "Gen", translation: "KJV" },
        { id: "2", name: "Exodus", abbreviation: "Exo", translation: "KJV" },
      ];

      // Mock implementation
      mockedFetchAllBooks.mockResolvedValue(mockBooks);

      // Test
      const result = await bibleService.fetchAllBooks(translation);

      // Assertions
      expect(mockedFetchAllBooks).toHaveBeenCalledWith(translation);
      expect(result).toEqual(mockBooks);
    });
  });

  describe("fetchBookByName", () => {
    it("should return a book by name", async () => {
      // Mock data
      const bookName = "Genesis";
      const translation = "KJV";
      const mockBook = {
        id: "1",
        name: "Genesis",
        abbreviation: "Gen",
        translation: "KJV",
      };

      // Mock implementation
      mockedFetchBookByName.mockResolvedValue(mockBook);

      // Test
      const result = await bibleService.fetchBookByName(bookName, translation);

      // Assertions
      expect(mockedFetchBookByName).toHaveBeenCalledWith(bookName, translation);
      expect(result).toEqual(mockBook);
    });

    it("should return null if book not found", async () => {
      // Mock implementation
      mockedFetchBookByName.mockResolvedValue(null);

      // Test
      const result = await bibleService.fetchBookByName(
        "NonexistentBook",
        "KJV"
      );

      // Assertions
      expect(mockedFetchBookByName).toHaveBeenCalledWith(
        "NonexistentBook",
        "KJV"
      );
      expect(result).toBeNull();
    });
  });

  describe("fetchChaptersByBookName", () => {
    it("should return chapters for a book", async () => {
      // Mock data
      const bookName = "Genesis";
      const translation = "KJV";
      const mockChapters = [
        { id: "1", book_id: "1", chapter_number: 1 },
        { id: "2", book_id: "1", chapter_number: 2 },
      ];

      // Mock implementation
      mockedFetchChaptersByBookName.mockResolvedValue(mockChapters);

      // Test
      const result = await bibleService.fetchChaptersByBookName(
        bookName,
        translation
      );

      // Assertions
      expect(mockedFetchChaptersByBookName).toHaveBeenCalledWith(
        bookName,
        translation
      );
      expect(result).toEqual(mockChapters);
    });
  });

  describe("fetchChapterByBookNameAndNumber", () => {
    it("should return a specific chapter", async () => {
      // Mock data
      const bookName = "Genesis";
      const chapterNumber = 1;
      const translation = "KJV";
      const mockChapter = { id: "1", book_id: "1", chapter_number: 1 };

      // Mock implementation
      mockedFetchChapterByBookNameAndNumber.mockResolvedValue(mockChapter);

      // Test
      const result = await bibleService.fetchChapterByBookNameAndNumber(
        bookName,
        chapterNumber,
        translation
      );

      // Assertions
      expect(mockedFetchChapterByBookNameAndNumber).toHaveBeenCalledWith(
        bookName,
        chapterNumber,
        translation
      );
      expect(result).toEqual(mockChapter);
    });
  });

  describe("fetchVersesByBookNameAndChapter", () => {
    it("should return verses for a chapter", async () => {
      // Mock data
      const bookName = "Genesis";
      const chapterNumber = 1;
      const translation = "KJV";
      const mockVerses = [
        {
          id: "1",
          book_id: "1",
          chapter: 1,
          verse: 1,
          text: "In the beginning God created the heaven and the earth.",
        },
        {
          id: "2",
          book_id: "1",
          chapter: 1,
          verse: 2,
          text: "And the earth was without form, and void; and darkness was upon the face of the deep.",
        },
      ];

      // Mock implementation
      mockedFetchVersesByBookNameAndChapter.mockResolvedValue(mockVerses);

      // Test
      const result = await bibleService.fetchVersesByBookNameAndChapter(
        bookName,
        chapterNumber,
        translation
      );

      // Assertions
      expect(mockedFetchVersesByBookNameAndChapter).toHaveBeenCalledWith(
        bookName,
        chapterNumber,
        translation
      );
      expect(result).toEqual(mockVerses);
    });
  });

  describe("fetchVerseByBookNameChapterAndVerse", () => {
    it("should return a specific verse", async () => {
      // Mock data
      const bookName = "Genesis";
      const chapterNumber = 1;
      const verseNumber = 1;
      const translation = "KJV";
      const mockVerse = {
        id: "1",
        book_id: "1",
        chapter: 1,
        verse: 1,
        text: "In the beginning God created the heaven and the earth.",
      };

      // Mock implementation
      mockedFetchVerseByBookNameChapterAndVerse.mockResolvedValue(mockVerse);

      // Test
      const result = await bibleService.fetchVerseByBookNameChapterAndVerse(
        bookName,
        chapterNumber,
        verseNumber,
        translation
      );

      // Assertions
      expect(mockedFetchVerseByBookNameChapterAndVerse).toHaveBeenCalledWith(
        bookName,
        chapterNumber,
        verseNumber,
        translation
      );
      expect(result).toEqual(mockVerse);
    });
  });

  describe("searchBible", () => {
    it("should search the Bible for verses", async () => {
      // Mock data
      const query = "beginning";
      const translation = "KJV";
      const mockResults = [
        {
          id: "1",
          book_id: "1",
          book_name: "Genesis",
          chapter: 1,
          verse: 1,
          text: "In the beginning God created the heaven and the earth.",
        },
      ];

      // Mock implementation
      mockedSearchBible.mockResolvedValue(mockResults);

      // Test
      const result = await bibleService.searchBible(query, translation);

      // Assertions
      expect(mockedSearchBible).toHaveBeenCalledWith(query, translation);
      expect(result).toEqual(mockResults);
    });

    it("should handle empty search query", async () => {
      // Test & Assertion
      await expect(bibleService.searchBible("", "KJV")).resolves.toEqual([]);
      expect(mockedSearchBible).not.toHaveBeenCalled();
    });
  });
});
