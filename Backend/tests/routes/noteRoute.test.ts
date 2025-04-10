import request from "supertest";
import express from "express";
import { jest, describe, it, expect, beforeEach } from "@jest/globals";

import noteRouter from "../../src/routes/noteRoute";
import * as noteService from "../../src/service/noteService";
import { httpLogger } from "../../src/utils/logger";
import { HandleErrorWithLogger } from "../../src/utils/error/handler";
import { NotFoundError, APIError } from "../../src/utils/error/errors";

// Define proper types for mocked functions
const mockedGetNotesByUserId =
  noteService.getNotesByUserId as jest.MockedFunction<
    typeof noteService.getNotesByUserId
  >;
const mockedGetNoteById = noteService.getNoteById as jest.MockedFunction<
  typeof noteService.getNoteById
>;
const mockedCreateNote = noteService.createNote as jest.MockedFunction<
  typeof noteService.createNote
>;
const mockedUpdateNote = noteService.updateNote as jest.MockedFunction<
  typeof noteService.updateNote
>;
const mockedDeleteNote = noteService.deleteNote as jest.MockedFunction<
  typeof noteService.deleteNote
>;

// Mock the note service
jest.mock("../../src/service/noteService");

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
app.use("/api/notes", noteRouter);
app.use(HandleErrorWithLogger);

describe("Note Routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /users/:userId/notes", () => {
    it("should return all notes for a user", async () => {
      const mockNotes = [
        {
          id: 1,
          userId: 1,
          verseId: "123",
          content: "This is a note about Genesis",
          createdAt: "2023-01-01T00:00:00.000Z",
          updatedAt: "2023-01-01T00:00:00.000Z",
        },
      ];
      mockedGetNotesByUserId.mockResolvedValue(mockNotes);

      const response = await request(app).get("/api/notes/users/1/notes");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockNotes });
      expect(mockedGetNotesByUserId).toHaveBeenCalledWith(1);
    });

    it("should handle errors when fetching notes", async () => {
      mockedGetNotesByUserId.mockRejectedValue(new Error("Database error"));

      const response = await request(app).get("/api/notes/users/1/notes");

      expect(response.status).toBe(500);
    });
  });

  describe("GET /:id", () => {
    it("should return a specific note", async () => {
      const mockNote = {
        id: 1,
        userId: 1,
        verseId: "123",
        content: "This is a note about Genesis",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedGetNoteById.mockResolvedValue(mockNote);

      const response = await request(app).get("/api/notes/1");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: mockNote });
      expect(mockedGetNoteById).toHaveBeenCalledWith(1);
    });

    it("should handle note not found", async () => {
      mockedGetNoteById.mockResolvedValue(null);

      const response = await request(app).get("/api/notes/999");

      expect(response.status).toBe(404);
    });
  });

  describe("POST /", () => {
    it("should create a new note", async () => {
      const noteData = {
        userId: 1,
        verseId: "123",
        content: "This is a new note",
      };
      const createdNote = {
        id: 1,
        userId: 1,
        verseId: "123",
        content: "This is a new note",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedCreateNote.mockResolvedValue(createdNote);

      const response = await request(app).post("/api/notes").send(noteData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ response: createdNote });
      expect(mockedCreateNote).toHaveBeenCalledWith(noteData);
    });

    it("should handle errors when creating a note", async () => {
      const noteData = {
        userId: 1,
        verseId: "123",
        content: "This is a new note",
      };
      mockedCreateNote.mockRejectedValue(
        new APIError("A note already exists for this verse")
      );

      const response = await request(app).post("/api/notes").send(noteData);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        message: "A note already exists for this verse",
      });
    });
  });

  describe("PUT /:id", () => {
    it("should update a note", async () => {
      const noteData = {
        content: "Updated note content",
      };
      const updatedNote = {
        id: 1,
        userId: 1,
        verseId: "123",
        content: "Updated note content",
        createdAt: "2023-01-01T00:00:00.000Z",
        updatedAt: "2023-01-01T00:00:00.000Z",
      };
      mockedUpdateNote.mockResolvedValue(updatedNote);

      const response = await request(app).put("/api/notes/1").send(noteData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: updatedNote });
      expect(mockedUpdateNote).toHaveBeenCalledWith(1, noteData);
    });

    it("should handle note not found when updating", async () => {
      const noteData = {
        content: "Updated note content",
      };
      mockedUpdateNote.mockResolvedValue(null);

      const response = await request(app).put("/api/notes/999").send(noteData);

      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /:id", () => {
    it("should delete a note", async () => {
      mockedDeleteNote.mockResolvedValue(true);

      const response = await request(app).delete("/api/notes/1");

      expect(response.status).toBe(204);
      expect(mockedDeleteNote).toHaveBeenCalledWith(1);
    });

    it("should handle note not found when deleting", async () => {
      mockedDeleteNote.mockResolvedValue(false);

      const response = await request(app).delete("/api/notes/999");

      expect(response.status).toBe(404);
    });
  });

  describe("Error handling", () => {
    it("should handle NotFoundError", async () => {
      mockedGetNoteById.mockImplementation(() => {
        throw new NotFoundError("Note not found");
      });

      const response = await request(app).get("/api/notes/999");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Note not found" });
    });

    it("should handle internal errors", async () => {
      mockedGetNotesByUserId.mockImplementation(() => {
        throw new Error("Database connection failed");
      });

      const response = await request(app).get("/api/notes/users/1/notes");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Database connection failed" });
    });
  });
});
