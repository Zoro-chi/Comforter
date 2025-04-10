import request from "supertest";
import express from "express";
import { jest, describe, it, expect, beforeEach } from "@jest/globals";

import bibleRouter from "../../src/routes/bibleRoute";
import * as bibleService from "../../src/service/bibleService";
import { httpLogger } from "../../src/utils/logger";
import { HandleErrorWithLogger } from "../../src/utils/error/handler";
import { NotFoundError, APIError } from "../../src/utils/error/errors";
import { STATUS_CODES } from "../../src/utils/error/status-codes";

// Define proper types for mocked functions with proper TypeScript typing
const mockedFetchTranslations =
  bibleService.fetchTranslations as jest.MockedFunction<
    typeof bibleService.fetchTranslations
  >;
const mockedFetchAllBooks = bibleService.fetchAllBooks as jest.MockedFunction<
  typeof bibleService.fetchAllBooks
>;
const mockedFetchBookByName =
  bibleService.fetchBookByName as jest.MockedFunction<
    typeof bibleService.fetchBookByName
  >;
const mockedFetchChaptersByBookName =
  bibleService.fetchChaptersByBookName as jest.MockedFunction<
    typeof bibleService.fetchChaptersByBookName
  >;
const mockedFetchChapterByBookNameAndNumber =
  bibleService.fetchChapterByBookNameAndNumber as jest.MockedFunction<
    typeof bibleService.fetchChapterByBookNameAndNumber
  >;
const mockedFetchVersesByBookNameAndChapter =
  bibleService.fetchVersesByBookNameAndChapter as jest.MockedFunction<
    typeof bibleService.fetchVersesByBookNameAndChapter
  >;
const mockedFetchVerseByBookNameChapterAndVerse =
  bibleService.fetchVerseByBookNameChapterAndVerse as jest.MockedFunction<
    typeof bibleService.fetchVerseByBookNameChapterAndVerse
  >;
const mockedSearchBible = bibleService.searchBible as jest.MockedFunction<
  typeof bibleService.searchBible
>;

// Mock the bible service
jest.mock("../../src/service/bibleService");

// Mock the logger
jest.mock("../../src/utils/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
  },
  httpLogger: jest.fn(
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      next();
    }
  ),
}));

// Set up the Express app for testing
const app = express();
// Apply your HTTP logger middleware (optional for tests)
app.use(httpLogger);
// Apply the JSON parser middleware
app.use(express.json());
// Mount the Bible router
app.use("/api/bible", bibleRouter);
// Apply your custom error handler
app.use(HandleErrorWithLogger);

describe("Bible Routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /translations", () => {
    it("should return available translations", async () => {
      // Mock implementation
      const mockTranslations = [
        {
          id: "1",
          code: "KJV",
          name: "King James Version",
          description: "The King James Version",
          license: "Public Domain",
        },
      ];
      mockedFetchTranslations.mockResolvedValue(mockTranslations);

      // Test
      const response = await request(app).get("/api/bible/translations");

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockTranslations });
      expect(mockedFetchTranslations).toHaveBeenCalledTimes(1);
    });

    it("should handle errors", async () => {
      // Mock implementation
      mockedFetchTranslations.mockRejectedValue(new Error("Database error"));

      // Test
      const response = await request(app).get("/api/bible/translations");

      // Assertions
      expect(response.status).toBe(500);
    });
  });

  describe("GET /books", () => {
    it("should return all books from default translation", async () => {
      // Mock implementation
      const mockBooks = [
        { id: "1", name: "Genesis", abbreviation: "Gen", translation: "KJV" },
        { id: "2", name: "Exodus", abbreviation: "Exo", translation: "KJV" },
      ];
      mockedFetchAllBooks.mockResolvedValue(mockBooks);

      // Test
      const response = await request(app).get("/api/bible/books");

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockBooks });
      expect(mockedFetchAllBooks).toHaveBeenCalledWith("KJV");
    });
  });

  describe("GET /:translation/books", () => {
    it("should return all books from specified translation", async () => {
      // Mock implementation
      const mockBooks = [
        { id: "1", name: "Genesis", abbreviation: "Gen", translation: "NIV" },
        { id: "2", name: "Exodus", abbreviation: "Exo", translation: "NIV" },
      ];
      mockedFetchAllBooks.mockResolvedValue(mockBooks);

      // Test
      const response = await request(app).get("/api/bible/NIV/books");

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockBooks });
      expect(mockedFetchAllBooks).toHaveBeenCalledWith("NIV");
    });
  });

  describe("GET /books/name/:name", () => {
    it("should return a specific book by name", async () => {
      // Mock implementation
      const mockBook = {
        id: "1",
        name: "Genesis",
        abbreviation: "Gen",
        translation: "KJV",
      };
      mockedFetchBookByName.mockResolvedValue(mockBook);

      // Test
      const response = await request(app).get("/api/bible/books/name/Genesis");

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockBook });
      expect(mockedFetchBookByName).toHaveBeenCalledWith("Genesis", "KJV");
    });

    it("should handle book not found", async () => {
      // Mock implementation
      mockedFetchBookByName.mockResolvedValue(null);

      // Test
      const response = await request(app).get(
        "/api/bible/books/name/InvalidBook"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: null });
    });
  });

  describe("GET /books/:bookName/chapters", () => {
    it("should return all chapters for a specific book", async () => {
      // Mock implementation
      const mockChapters = [
        { id: "1", book_id: "1", chapter_number: 1 },
        { id: "2", book_id: "1", chapter_number: 2 },
      ];
      mockedFetchChaptersByBookName.mockResolvedValue(mockChapters);

      // Test
      const response = await request(app).get(
        "/api/bible/books/Genesis/chapters"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockChapters });
      expect(mockedFetchChaptersByBookName).toHaveBeenCalledWith(
        "Genesis",
        "KJV"
      );
    });
  });

  describe("GET /:translation/books/:bookName/chapters", () => {
    it("should return all chapters for a specific book with specified translation", async () => {
      // Mock implementation
      const mockChapters = [
        { id: "1", book_id: "1", chapter_number: 1 },
        { id: "2", book_id: "1", chapter_number: 2 },
      ];
      mockedFetchChaptersByBookName.mockResolvedValue(mockChapters);

      // Test
      const response = await request(app).get(
        "/api/bible/NIV/books/Genesis/chapters"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockChapters });
      expect(mockedFetchChaptersByBookName).toHaveBeenCalledWith(
        "Genesis",
        "NIV"
      );
    });
  });

  describe("GET /books/:bookName/chapters/:chapterNumber", () => {
    it("should return a specific chapter", async () => {
      // Mock implementation
      const mockChapter = { id: "1", book_id: "1", chapter_number: 1 };
      mockedFetchChapterByBookNameAndNumber.mockResolvedValue(mockChapter);

      // Test
      const response = await request(app).get(
        "/api/bible/books/Genesis/chapters/1"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockChapter });
      expect(mockedFetchChapterByBookNameAndNumber).toHaveBeenCalledWith(
        "Genesis",
        1,
        "KJV"
      );
    });
  });

  describe("GET /:translation/books/:bookName/chapters/:chapterNumber", () => {
    it("should return a specific chapter with specified translation", async () => {
      // Mock implementation
      const mockChapter = { id: "1", book_id: "1", chapter_number: 1 };
      mockedFetchChapterByBookNameAndNumber.mockResolvedValue(mockChapter);

      // Test
      const response = await request(app).get(
        "/api/bible/NIV/books/John/chapters/3"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockChapter });
      expect(mockedFetchChapterByBookNameAndNumber).toHaveBeenCalledWith(
        "John",
        3,
        "NIV"
      );
    });
  });

  describe("GET /books/:bookName/chapters/:chapterNumber/verses", () => {
    it("should return verses for a specific chapter", async () => {
      // Mock implementation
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
      mockedFetchVersesByBookNameAndChapter.mockResolvedValue(mockVerses);

      // Test
      const response = await request(app).get(
        "/api/bible/books/Genesis/chapters/1/verses"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockVerses });
      expect(mockedFetchVersesByBookNameAndChapter).toHaveBeenCalledWith(
        "Genesis",
        1,
        "KJV"
      );
    });
  });

  describe("GET /:translation/books/:bookName/chapters/:chapterNumber/verses", () => {
    it("should return verses for a specific chapter with specified translation", async () => {
      // Mock implementation
      const mockVerses = [
        {
          id: "1",
          book_id: "1",
          chapter: 1,
          verse: 1,
          text: "In the beginning God created the heavens and the earth.",
        },
        {
          id: "2",
          book_id: "1",
          chapter: 1,
          verse: 2,
          text: "Now the earth was formless and empty, darkness was over the surface of the deep.",
        },
      ];
      mockedFetchVersesByBookNameAndChapter.mockResolvedValue(mockVerses);

      // Test
      const response = await request(app).get(
        "/api/bible/NIV/books/Genesis/chapters/1/verses"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockVerses });
      expect(mockedFetchVersesByBookNameAndChapter).toHaveBeenCalledWith(
        "Genesis",
        1,
        "NIV"
      );
    });
  });

  describe("GET /books/:bookName/chapters/:chapterNumber/verses/:verseNumber", () => {
    it("should return a specific verse", async () => {
      // Mock implementation
      const mockVerse = {
        id: "1",
        book_id: "1",
        chapter: 1,
        verse: 1,
        text: "In the beginning God created the heaven and the earth.",
      };
      mockedFetchVerseByBookNameChapterAndVerse.mockResolvedValue(mockVerse);

      // Test
      const response = await request(app).get(
        "/api/bible/books/Genesis/chapters/1/verses/1"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockVerse });
      expect(mockedFetchVerseByBookNameChapterAndVerse).toHaveBeenCalledWith(
        "Genesis",
        1,
        1,
        "KJV"
      );
    });
  });

  describe("GET /:translation/books/:bookName/chapters/:chapterNumber/verses/:verseNumber", () => {
    it("should return a specific verse with specified translation", async () => {
      // Mock implementation
      const mockVerse = {
        id: "26153",
        book_id: "43",
        chapter: 3,
        verse: 16,
        text: "For God so loved the world that he gave his one and only Son.",
      };
      mockedFetchVerseByBookNameChapterAndVerse.mockResolvedValue(mockVerse);

      // Test
      const response = await request(app).get(
        "/api/bible/NIV/books/John/chapters/3/verses/16"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockVerse });
      expect(mockedFetchVerseByBookNameChapterAndVerse).toHaveBeenCalledWith(
        "John",
        3,
        16,
        "NIV"
      );
    });
  });

  describe("POST /search", () => {
    it("should search the Bible for verses", async () => {
      // Mock implementation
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
      mockedSearchBible.mockResolvedValue(mockResults);

      // Test
      const response = await request(app)
        .post("/api/bible/search")
        .send({ query: "beginning" });

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockResults });
      expect(mockedSearchBible).toHaveBeenCalledWith("beginning", "KJV");
    });
  });

  describe("POST /:translation/search", () => {
    it("should search the Bible with specific translation", async () => {
      // Mock implementation
      const mockResults = [
        {
          id: "26153",
          book_id: "43",
          book_name: "John",
          chapter: 3,
          verse: 16,
          text: "For God so loved the world that he gave his one and only Son.",
        },
      ];
      mockedSearchBible.mockResolvedValue(mockResults);

      // Test
      const response = await request(app)
        .post("/api/bible/NIV/search")
        .send({ query: "loved" });

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockResults });
      expect(mockedSearchBible).toHaveBeenCalledWith("loved", "NIV");
    });

    it("should handle empty search query", async () => {
      // Test with empty query
      const response = await request(app)
        .post("/api/bible/NIV/search")
        .send({ query: "" });

      // Assertions
      expect(response.status).toBe(200);
    });
  });

  // Add the error handling tests here
  describe("Error handling", () => {
    it("should handle NotFoundError", async () => {
      // Mock service to throw NotFoundError
      mockedFetchBookByName.mockImplementation(() => {
        throw new NotFoundError("Book not found");
      });

      // Test
      const response = await request(app).get(
        "/api/bible/books/name/NonexistentBook"
      );

      // Assertions
      expect(response.status).toBe(404); // Should match your NOT_FOUND status code
      expect(response.body).toEqual({ message: "Book not found" });
    });

    // it('should handle validation errors', async () => {
    //   // Mock service to throw API Error
    //   // Your APIError constructor doesn't take a status code parameter
    //   mockedSearchBible.mockImplementation(() => {
    //     // Create an error with just the message
    //     const error = new APIError('Search query is required');
    //     // Your specific API may vary, adjust as needed:
    //     error.statusCode = STATUS_CODES.BAD_REQUEST;
    //     throw error;
    //   });

    //   // Test
    //   const response = await request(app)
    //     .post('/api/bible/search')
    //     .send({ query: '' });

    //   // Assertions
    //   expect(response.status).toBe(STATUS_CODES.BAD_REQUEST); // Bad request
    //   expect(response.body.message).toBe('Search query is required');
    // });

    it("should handle internal errors", async () => {
      // Mock service to throw generic error
      mockedFetchAllBooks.mockImplementation(() => {
        throw new Error("Database connection failed");
      });

      // Test
      const response = await request(app).get("/api/bible/books");

      // Assertions
      expect(response.status).toBe(500); // Internal error
      expect(response.body).toEqual({ message: "Database connection failed" });
    });
  });
});
