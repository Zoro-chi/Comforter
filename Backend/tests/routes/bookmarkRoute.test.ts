import request from "supertest";
import express from "express";
import { jest, describe, it, expect, beforeEach } from "@jest/globals";

import bookmarkRouter from "../../src/routes/bookmarkRoute";
import * as bookmarkService from "../../src/service/bookmarkService";
import { httpLogger } from "../../src/utils/logger";
import { HandleErrorWithLogger } from "../../src/utils/error/handler";
import { NotFoundError, APIError } from "../../src/utils/error/errors";

// Define proper types for mocked functions
const mockedGetBookmarksByUserId =
  bookmarkService.getBookmarksByUserId as jest.MockedFunction<
    typeof bookmarkService.getBookmarksByUserId
  >;
const mockedGetBookmarkById =
  bookmarkService.getBookmarkById as jest.MockedFunction<
    typeof bookmarkService.getBookmarkById
  >;
const mockedCreateBookmark =
  bookmarkService.createBookmark as jest.MockedFunction<
    typeof bookmarkService.createBookmark
  >;
const mockedUpdateBookmark =
  bookmarkService.updateBookmark as jest.MockedFunction<
    typeof bookmarkService.updateBookmark
  >;
const mockedDeleteBookmark =
  bookmarkService.deleteBookmark as jest.MockedFunction<
    typeof bookmarkService.deleteBookmark
  >;

// Mock the bookmark service
jest.mock("../../src/service/bookmarkService");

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
app.use(httpLogger);
app.use(express.json());
app.use("/api/bookmarks", bookmarkRouter);
app.use(HandleErrorWithLogger);

describe("Bookmark Routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /users/:userId/bookmarks", () => {
    it("should return all bookmarks for a user", async () => {
      // Mock implementation
      const mockBookmarks = [
        {
          id: 1,
          userId: 1,
          verseId: "123",
          chapterId: undefined,
          name: "My favorite verse",
          createdAt: "2023-01-01T00:00:00.000Z",
          updatedAt: "2023-01-01T00:00:00.000Z",
        },
        {
          id: 2,
          userId: 1,
          verseId: undefined,
          chapterId: "456",
          name: "Study chapter",
          createdAt: "2023-01-02T00:00:00.000Z",
          updatedAt: "2023-01-02T00:00:00.000Z",
        },
      ];
      mockedGetBookmarksByUserId.mockResolvedValue(mockBookmarks);

      // Test
      const response = await request(app).get(
        "/api/bookmarks/users/1/bookmarks"
      );

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockBookmarks });
      expect(mockedGetBookmarksByUserId).toHaveBeenCalledWith(1);
    });

    it("should handle errors when fetching bookmarks", async () => {
      // Mock implementation
      mockedGetBookmarksByUserId.mockRejectedValue(new Error("Database error"));

      // Test
      const response = await request(app).get(
        "/api/bookmarks/users/1/bookmarks"
      );

      // Assertions
      expect(response.status).toBe(500);
    });
  });

  describe("GET /:id", () => {
    it("should return a specific bookmark", async () => {
      // Mock implementation
      const mockBookmark = {
        id: 1,
        userId: 1,
        verseId: "123",
        chapterId: undefined,
        name: "My favorite verse",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedGetBookmarkById.mockResolvedValue(mockBookmark);

      // Test
      const response = await request(app).get("/api/bookmarks/1");

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockBookmark });
      expect(mockedGetBookmarkById).toHaveBeenCalledWith(1);
    });

    it("should handle bookmark not found", async () => {
      // Mock implementation
      mockedGetBookmarkById.mockResolvedValue(null);

      // Test
      const response = await request(app).get("/api/bookmarks/999");

      // Assertions
      expect(response.status).toBe(404);
    });
  });

  describe("POST /", () => {
    it("should create a new verse bookmark", async () => {
      // Mock implementation
      const bookmarkData = {
        userId: 1,
        verseId: "123",
        name: "My favorite verse",
      };
      const createdBookmark = {
        id: 1,
        userId: 1,
        verseId: "123",
        chapterId: undefined,
        name: "My favorite verse",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedCreateBookmark.mockResolvedValue(createdBookmark);

      // Test
      const response = await request(app)
        .post("/api/bookmarks")
        .send(bookmarkData);

      // Assertions
      expect(response.status).toBe(201);
      expect(response.body).toEqual({ response: createdBookmark });
      expect(mockedCreateBookmark).toHaveBeenCalledWith(bookmarkData);
    });

    it("should create a new chapter bookmark", async () => {
      // Mock implementation
      const bookmarkData = {
        userId: 1,
        chapterId: "456",
        name: "Study chapter",
      };
      const createdBookmark = {
        id: 2,
        userId: 1,
        verseId: undefined,
        chapterId: "456",
        name: "Study chapter",
        createdAt: "2023-01-02T00:00:00.000Z",
        updatedAt: "2023-01-02T00:00:00.000Z",
      };
      mockedCreateBookmark.mockResolvedValue(createdBookmark);

      // Test
      const response = await request(app)
        .post("/api/bookmarks")
        .send(bookmarkData);

      // Assertions
      expect(response.status).toBe(201);
      expect(response.body).toEqual({ response: createdBookmark });
      expect(mockedCreateBookmark).toHaveBeenCalledWith(bookmarkData);
    });

    it("should handle errors when creating a bookmark", async () => {
      // Mock implementation
      const bookmarkData = {
        userId: 1,
        verseId: "123",
        name: "My favorite verse",
      };
      mockedCreateBookmark.mockRejectedValue(
        new APIError("A bookmark already exists for this content")
      );

      // Test
      const response = await request(app)
        .post("/api/bookmarks")
        .send(bookmarkData);

      // Assertions
      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        message: "A bookmark already exists for this content",
      });
    });
  });

  describe("PUT /:id", () => {
    it("should update a bookmark", async () => {
      // Mock implementation
      const bookmarkData = {
        name: "Updated bookmark name",
      };
      const updatedBookmark = {
        id: 1,
        userId: 1,
        verseId: "123",
        chapterId: undefined,
        name: "Updated bookmark name",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedUpdateBookmark.mockResolvedValue(updatedBookmark);

      // Test
      const response = await request(app)
        .put("/api/bookmarks/1")
        .send(bookmarkData);

      // Assertions
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: updatedBookmark });
      expect(mockedUpdateBookmark).toHaveBeenCalledWith(1, bookmarkData);
    });

    it("should handle bookmark not found when updating", async () => {
      // Mock implementation
      const bookmarkData = {
        name: "Updated bookmark name",
      };
      mockedUpdateBookmark.mockResolvedValue(null);

      // Test
      const response = await request(app)
        .put("/api/bookmarks/999")
        .send(bookmarkData);

      // Assertions
      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /:id", () => {
    it("should delete a bookmark", async () => {
      // Mock implementation
      mockedDeleteBookmark.mockResolvedValue(true);

      // Test
      const response = await request(app).delete("/api/bookmarks/1");

      // Assertions
      expect(response.status).toBe(204);
      expect(mockedDeleteBookmark).toHaveBeenCalledWith(1);
    });

    it("should handle bookmark not found when deleting", async () => {
      // Mock implementation
      mockedDeleteBookmark.mockResolvedValue(false);

      // Test
      const response = await request(app).delete("/api/bookmarks/999");

      // Assertions
      expect(response.status).toBe(404);
    });
  });

  describe("Error handling", () => {
    it("should handle NotFoundError", async () => {
      // Mock service to throw NotFoundError
      mockedGetBookmarkById.mockImplementation(() => {
        throw new NotFoundError("Bookmark not found");
      });

      // Test
      const response = await request(app).get("/api/bookmarks/999");

      // Assertions
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Bookmark not found" });
    });

    it("should handle internal errors", async () => {
      // Mock service to throw generic error
      mockedGetBookmarksByUserId.mockImplementation(() => {
        throw new Error("Database connection failed");
      });

      // Test
      const response = await request(app).get(
        "/api/bookmarks/users/1/bookmarks"
      );

      // Assertions
      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Database connection failed" });
    });
  });
});
