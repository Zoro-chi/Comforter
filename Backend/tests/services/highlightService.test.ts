import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import * as highlightRepository from "../../src/repository/highlightRepository";
import * as highlightService from "../../src/service/highlightService";
import { APIError } from "../../src/utils/error/errors";

// Mock the highlight repository
jest.mock("../../src/repository/highlightRepository");

// Define proper types for mocked functions
const mockedFindAllByUserId =
  highlightRepository.findAllByUserId as jest.MockedFunction<
    typeof highlightRepository.findAllByUserId
  >;
const mockedFindById = highlightRepository.findById as jest.MockedFunction<
  typeof highlightRepository.findById
>;
const mockedCreate = highlightRepository.create as jest.MockedFunction<
  typeof highlightRepository.create
>;
const mockedUpdate = highlightRepository.update as jest.MockedFunction<
  typeof highlightRepository.update
>;
const mockedRemove = highlightRepository.remove as jest.MockedFunction<
  typeof highlightRepository.remove
>;
const mockedFindByUserAndVerse =
  highlightRepository.findByUserAndVerse as jest.MockedFunction<
    typeof highlightRepository.findByUserAndVerse
  >;

describe("Highlight Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getHighlightsByUserId", () => {
    it("should return all highlights for a user", async () => {
      // Mock data
      const userId = 1;
      const mockHighlights = [
        {
          id: 1,
          user_id: userId,
          verse_id: 123,
          color: "yellow",
          created_at: new Date("2023-01-01"),
          updated_at: new Date("2023-01-01"),
        },
      ];

      // Mock implementation
      mockedFindAllByUserId.mockResolvedValue(mockHighlights as any);

      // Test
      const result = await highlightService.getHighlightsByUserId(userId);

      // Assertions
      expect(mockedFindAllByUserId).toHaveBeenCalledWith(userId);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 1,
        userId: userId,
        verseId: "123",
        color: "yellow",
        createdAt: mockHighlights[0].created_at.toISOString(),
        updatedAt: mockHighlights[0].updated_at.toISOString(),
      });
    });

    it("should handle errors", async () => {
      // Mock implementation
      mockedFindAllByUserId.mockRejectedValue(new Error("Database error"));

      // Test & Assertion
      await expect(highlightService.getHighlightsByUserId(1)).rejects.toThrow(
        APIError
      );
    });
  });

  describe("getHighlightById", () => {
    it("should return a specific highlight", async () => {
      // Mock data
      const highlightId = 1;
      const mockHighlight = {
        id: highlightId,
        user_id: 1,
        verse_id: 123,
        color: "yellow",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementation
      mockedFindById.mockResolvedValue(mockHighlight as any);

      // Test
      const result = await highlightService.getHighlightById(highlightId);

      // Assertions
      expect(mockedFindById).toHaveBeenCalledWith(highlightId);
      expect(result).toEqual({
        id: highlightId,
        userId: 1,
        verseId: "123",
        color: "yellow",
        createdAt: mockHighlight.created_at.toISOString(),
        updatedAt: mockHighlight.updated_at.toISOString(),
      });
    });

    it("should return null if highlight not found", async () => {
      // Mock implementation
      mockedFindById.mockResolvedValue(null);

      // Test
      const result = await highlightService.getHighlightById(999);

      // Assertions
      expect(mockedFindById).toHaveBeenCalledWith(999);
      expect(result).toBeNull();
    });
  });

  describe("createHighlight", () => {
    it("should create a new highlight if none exists", async () => {
      // Mock data
      const highlightData = {
        userId: 1,
        verseId: "123",
        color: "yellow",
      };
      const mockCreatedHighlight = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        color: "yellow",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };

      // Mock implementations
      mockedFindByUserAndVerse.mockResolvedValue(null);
      mockedCreate.mockResolvedValue(mockCreatedHighlight as any);

      // Test
      const result = await highlightService.createHighlight(highlightData);

      // Assertions
      expect(mockedFindByUserAndVerse).toHaveBeenCalledWith(1, 123);
      expect(mockedCreate).toHaveBeenCalledWith({
        user_id: 1,
        verse_id: 123,
        color: "yellow",
      });
      expect(result).toEqual({
        id: 1,
        userId: 1,
        verseId: "123",
        color: "yellow",
        createdAt: mockCreatedHighlight.created_at.toISOString(),
        updatedAt: mockCreatedHighlight.updated_at.toISOString(),
      });
    });

    it("should update existing highlight if one already exists", async () => {
      // Mock data
      const highlightData = {
        userId: 1,
        verseId: "123",
        color: "green",
      };
      const existingHighlight = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        color: "yellow",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-01"),
      };
      const updatedHighlight = {
        id: 1,
        user_id: 1,
        verse_id: 123,
        color: "green",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-02"),
      };

      // Mock implementations
      mockedFindByUserAndVerse.mockResolvedValue(existingHighlight as any);
      mockedUpdate.mockResolvedValue([1, [updatedHighlight]] as any);

      // Test
      const result = await highlightService.createHighlight(highlightData);

      // Assertions
      expect(mockedFindByUserAndVerse).toHaveBeenCalledWith(1, 123);
      expect(mockedUpdate).toHaveBeenCalledWith(1, { color: "green" });
      expect(result).toEqual({
        id: 1,
        userId: 1,
        verseId: "123",
        color: "green",
        createdAt: updatedHighlight.created_at.toISOString(),
        updatedAt: updatedHighlight.updated_at.toISOString(),
      });
    });
  });

  describe("updateHighlight", () => {
    it("should update a highlight", async () => {
      // Mock data
      const highlightId = 1;
      const highlightData = {
        color: "blue",
      };
      const updatedHighlight = {
        id: highlightId,
        user_id: 1,
        verse_id: 123,
        color: "blue",
        created_at: new Date("2023-01-01"),
        updated_at: new Date("2023-01-02"),
      };

      // Mock implementation
      mockedUpdate.mockResolvedValue([1, [updatedHighlight]] as any);

      // Test
      const result = await highlightService.updateHighlight(
        highlightId,
        highlightData
      );

      // Assertions
      expect(mockedUpdate).toHaveBeenCalledWith(highlightId, {
        color: "blue",
      });
      expect(result).toEqual({
        id: highlightId,
        userId: 1,
        verseId: "123",
        color: "blue",
        createdAt: updatedHighlight.created_at.toISOString(),
        updatedAt: updatedHighlight.updated_at.toISOString(),
      });
    });

    it("should return null if highlight not found", async () => {
      // Mock implementation
      mockedUpdate.mockResolvedValue([0, []] as any);

      // Test
      const result = await highlightService.updateHighlight(999, {
        color: "blue",
      });

      // Assertions
      expect(mockedUpdate).toHaveBeenCalledWith(999, { color: "blue" });
      expect(result).toBeNull();
    });
  });

  describe("deleteHighlight", () => {
    it("should delete a highlight", async () => {
      // Mock implementation
      mockedRemove.mockResolvedValue(1);

      // Test
      const result = await highlightService.deleteHighlight(1);

      // Assertions
      expect(mockedRemove).toHaveBeenCalledWith(1);
      expect(result).toBe(true);
    });

    it("should return false if highlight not found", async () => {
      // Mock implementation
      mockedRemove.mockResolvedValue(0);

      // Test
      const result = await highlightService.deleteHighlight(999);

      // Assertions
      expect(mockedRemove).toHaveBeenCalledWith(999);
      expect(result).toBe(false);
    });
  });
});
