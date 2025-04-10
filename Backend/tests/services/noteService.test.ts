import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import * as noteRepository from "../../src/repository/noteRepository";
import * as noteService from "../../src/service/noteService";
import { APIError } from "../../src/utils/error/errors";

// Mock the note repository
jest.mock("../../src/repository/noteRepository");

// Define proper types for mocked functions
const mockedFindAllByUserId =
  noteRepository.findAllByUserId as jest.MockedFunction<
    typeof noteRepository.findAllByUserId
  >;
const mockedFindById = noteRepository.findById as jest.MockedFunction<
  typeof noteRepository.findById
>;
const mockedCreate = noteRepository.create as jest.MockedFunction<
  typeof noteRepository.create
>;
const mockedUpdate = noteRepository.update as jest.MockedFunction<
  typeof noteRepository.update
>;
const mockedRemove = noteRepository.remove as jest.MockedFunction<
  typeof noteRepository.remove
>;
const mockedFindByUserAndVerse =
  noteRepository.findByUserAndVerse as jest.MockedFunction<
    typeof noteRepository.findByUserAndVerse
  >;

describe("Note Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getNotesByUserId", () => {
    it("should return all notes for a user", async () => {
      // Mock data
      const userId = 1;
      const mockNotes = [
        {
          id: 1,
          user_id: userId,
          verse_id: 123,
          content: "Test note content",
          created_at: new Date("2023-01-01"),
          updated_at: new Date("2023-01-01"),
        },
      ];

      // Mock implementation
      mockedFindAllByUserId.mockResolvedValue(mockNotes as any);

      // Test
      const result = await noteService.getNotesByUserId(userId);

      // Assertions
      expect(mockedFindAllByUserId).toHaveBeenCalledWith(userId);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 1,
        userId: userId,
        verseId: "123",
        content: "Test note content",
        createdAt: mockNotes[0].created_at.toISOString(),
        updatedAt: mockNotes[0].updated_at.toISOString(),
      });
    });

    it("should handle errors", async () => {
      // Mock implementation
      mockedFindAllByUserId.mockRejectedValue(new Error("Database error"));

      // Test & Assertion
      await expect(noteService.getNotesByUserId(1)).rejects.toThrow(APIError);
    });
  });

  describe("getNoteById", () => {
    it("should return a specific note", async () => {
      // Mock data
      const noteId = 1;
      const mockNote = {
        id: noteId,
        user_id: 1,
        verse_id: 123,
        content: "Test note content",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementation
      mockedFindById.mockResolvedValue(mockNote as any);

      // Test
      const result = await noteService.getNoteById(noteId);

      // Assertions
      expect(mockedFindById).toHaveBeenCalledWith(noteId);
      expect(result).toEqual({
        id: noteId,
        userId: 1,
        verseId: "123",
        content: "Test note content",
        createdAt: mockNote.created_at.toISOString(),
        updatedAt: mockNote.updated_at.toISOString(),
      });
    });

    it("should return null if note not found", async () => {
      // Mock implementation
      mockedFindById.mockResolvedValue(null);

      // Test
      const result = await noteService.getNoteById(999);

      // Assertions
      expect(mockedFindById).toHaveBeenCalledWith(999);
      expect(result).toBeNull();
    });
  });

  describe("createNote", () => {
    it("should create a new note", async () => {
      // Mock data
      const noteData = {
        userId: 1,
        verseId: "123",
        content: "New note content",
      };
      const mockCreatedNote = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        content: "New note content",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementations
      mockedFindByUserAndVerse.mockResolvedValue(null);
      mockedCreate.mockResolvedValue(mockCreatedNote as any);

      // Test
      const result = await noteService.createNote(noteData);

      // Assertions
      expect(mockedFindByUserAndVerse).toHaveBeenCalledWith(1, 123);
      expect(mockedCreate).toHaveBeenCalledWith({
        user_id: 1,
        verse_id: 123,
        content: "New note content",
      });
      expect(result).toEqual({
        id: 1,
        userId: 1,
        verseId: "123",
        content: "New note content",
        createdAt: mockCreatedNote.created_at.toISOString(),
        updatedAt: mockCreatedNote.updated_at.toISOString(),
      });
    });

    it("should throw error if note already exists for verse", async () => {
      // Mock data
      const noteData = {
        userId: 1,
        verseId: "123",
        content: "New note content",
      };
      const existingNote = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        content: "Existing note",
      };

      // Mock implementation
      mockedFindByUserAndVerse.mockResolvedValue(existingNote as any);

      // Test & Assertion
      await expect(noteService.createNote(noteData)).rejects.toThrow(
        "A note already exists for this verse"
      );
    });
  });

  describe("updateNote", () => {
    it("should update a note", async () => {
      // Mock data
      const noteId = 1;
      const noteData = {
        content: "Updated content",
      };
      const updatedNote = {
        id: noteId,
        user_id: 1,
        verse_id: 123,
        content: "Updated content",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-02"),
      };

      // Mock implementation
      mockedUpdate.mockResolvedValue([1, [updatedNote]] as any);

      // Test
      const result = await noteService.updateNote(noteId, noteData);

      // Assertions
      expect(mockedUpdate).toHaveBeenCalledWith(noteId, {
        content: "Updated content",
      });
      expect(result).toEqual({
        id: noteId,
        userId: 1,
        verseId: "123",
        content: "Updated content",
        createdAt: updatedNote.created_at.toISOString(),
        updatedAt: updatedNote.updated_at.toISOString(),
      });
    });

    it("should return null if note not found", async () => {
      // Mock implementation
      mockedUpdate.mockResolvedValue([0, []] as any);

      // Test
      const result = await noteService.updateNote(999, {
        content: "Updated content",
      });

      // Assertions
      expect(mockedUpdate).toHaveBeenCalledWith(999, {
        content: "Updated content",
      });
      expect(result).toBeNull();
    });
  });

  describe("deleteNote", () => {
    it("should delete a note", async () => {
      // Mock implementation
      mockedRemove.mockResolvedValue(1);

      // Test
      const result = await noteService.deleteNote(1);

      // Assertions
      expect(mockedRemove).toHaveBeenCalledWith(1);
      expect(result).toBe(true);
    });

    it("should return false if note not found", async () => {
      // Mock implementation
      mockedRemove.mockResolvedValue(0);

      // Test
      const result = await noteService.deleteNote(999);

      // Assertions
      expect(mockedRemove).toHaveBeenCalledWith(999);
      expect(result).toBe(false);
    });
  });
});
