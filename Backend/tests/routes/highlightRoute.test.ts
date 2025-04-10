import request from "supertest";
import express from "express";
import { jest, describe, it, expect, beforeEach } from "@jest/globals";

import highlightRouter from "../../src/routes/highlightRoute";
import * as highlightService from "../../src/service/highlightService";
import { httpLogger } from "../../src/utils/logger";
import { HandleErrorWithLogger } from "../../src/utils/error/handler";
import { NotFoundError, APIError } from "../../src/utils/error/errors";

// Define proper types for mocked functions
const mockedGetHighlightsByUserId =
  highlightService.getHighlightsByUserId as jest.MockedFunction<
    typeof highlightService.getHighlightsByUserId
  >;
const mockedGetHighlightById =
  highlightService.getHighlightById as jest.MockedFunction<
    typeof highlightService.getHighlightById
  >;
const mockedCreateHighlight =
  highlightService.createHighlight as jest.MockedFunction<
    typeof highlightService.createHighlight
  >;
const mockedUpdateHighlight =
  highlightService.updateHighlight as jest.MockedFunction<
    typeof highlightService.updateHighlight
  >;
const mockedDeleteHighlight =
  highlightService.deleteHighlight as jest.MockedFunction<
    typeof highlightService.deleteHighlight
  >;

// Mock the highlight service
jest.mock("../../src/service/highlightService");

// Mock the logger
jest.mock("../../src/utils/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
  },
  httpLogger: jest.fn(
    (req: express.Request, res: express.Response, next: express.NextFunction) =>
      next()
  ),
}));

// Set up the Express app for testing
const app = express();
app.use(httpLogger);
app.use(express.json());
app.use("/api/highlights", highlightRouter);
app.use(HandleErrorWithLogger);

describe("Highlight Routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /users/:userId/highlights", () => {
    it("should return all highlights for a user", async () => {
      const mockHighlights = [
        {
          id: 1,
          userId: 1,
          verseId: "123",
          color: "yellow",
          createdAt: "2023-01-01T00:00:00.000Z",
          updatedAt: "2023-01-01T00:00:00.000Z",
        },
      ];
      mockedGetHighlightsByUserId.mockResolvedValue(mockHighlights);

      const response = await request(app).get(
        "/api/highlights/users/1/highlights"
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockHighlights });
      expect(mockedGetHighlightsByUserId).toHaveBeenCalledWith(1);
    });

    it("should handle errors when fetching highlights", async () => {
      mockedGetHighlightsByUserId.mockRejectedValue(
        new Error("Database error")
      );

      const response = await request(app).get(
        "/api/highlights/users/1/highlights"
      );

      expect(response.status).toBe(500);
    });
  });

  describe("GET /:id", () => {
    it("should return a specific highlight", async () => {
      const mockHighlight = {
        id: 1,
        userId: 1,
        verseId: "123",
        color: "yellow",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedGetHighlightById.mockResolvedValue(mockHighlight);

      const response = await request(app).get("/api/highlights/1");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockHighlight });
      expect(mockedGetHighlightById).toHaveBeenCalledWith(1);
    });

    it("should handle highlight not found", async () => {
      mockedGetHighlightById.mockResolvedValue(null);

      const response = await request(app).get("/api/highlights/999");

      expect(response.status).toBe(404);
    });
  });

  describe("POST /", () => {
    it("should create a new highlight", async () => {
      const highlightData = {
        userId: 1,
        verseId: "123",
        color: "yellow",
      };
      const createdHighlight = {
        id: 1,
        userId: 1,
        verseId: "123",
        color: "yellow",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedCreateHighlight.mockResolvedValue(createdHighlight);

      const response = await request(app)
        .post("/api/highlights")
        .send(highlightData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ response: createdHighlight });
      expect(mockedCreateHighlight).toHaveBeenCalledWith(highlightData);
    });

    it("should update existing highlight if one already exists", async () => {
      const highlightData = {
        userId: 1,
        verseId: "123",
        color: "green",
      };
      const createdHighlight = {
        id: 1,
        userId: 1,
        verseId: "123",
        color: "green", // Updated color
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-02T00:00:00.000Z", // Updated time
      };
      mockedCreateHighlight.mockResolvedValue(createdHighlight);

      const response = await request(app)
        .post("/api/highlights")
        .send(highlightData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ response: createdHighlight });
    });
  });

  describe("PUT /:id", () => {
    it("should update a highlight", async () => {
      const highlightData = {
        color: "blue",
      };
      const updatedHighlight = {
        id: 1,
        userId: 1,
        verseId: "123",
        color: "blue",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedUpdateHighlight.mockResolvedValue(updatedHighlight);

      const response = await request(app)
        .put("/api/highlights/1")
        .send(highlightData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: updatedHighlight });
      expect(mockedUpdateHighlight).toHaveBeenCalledWith(1, highlightData);
    });

    it("should handle highlight not found when updating", async () => {
      const highlightData = {
        color: "blue",
      };
      mockedUpdateHighlight.mockResolvedValue(null);

      const response = await request(app)
        .put("/api/highlights/999")
        .send(highlightData);

      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /:id", () => {
    it("should delete a highlight", async () => {
      mockedDeleteHighlight.mockResolvedValue(true);

      const response = await request(app).delete("/api/highlights/1");

      expect(response.status).toBe(204);
      expect(mockedDeleteHighlight).toHaveBeenCalledWith(1);
    });

    it("should handle highlight not found when deleting", async () => {
      mockedDeleteHighlight.mockResolvedValue(false);

      const response = await request(app).delete("/api/highlights/999");

      expect(response.status).toBe(404);
    });
  });

  describe("Error handling", () => {
    it("should handle NotFoundError", async () => {
      mockedGetHighlightById.mockImplementation(() => {
        throw new NotFoundError("Highlight not found");
      });

      const response = await request(app).get("/api/highlights/999");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Highlight not found" });
    });

    it("should handle internal errors", async () => {
      mockedGetHighlightsByUserId.mockImplementation(() => {
        throw new Error("Database connection failed");
      });

      const response = await request(app).get(
        "/api/highlights/users/1/highlights"
      );

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Database connection failed" });
    });
  });
});
