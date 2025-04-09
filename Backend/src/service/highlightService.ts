import {
  CreateHighlightDTO,
  UpdateHighlightDTO,
  HighlightDTO,
} from "../dto/highlight";
import { APIError } from "../utils/error/errors";
import * as highlightRepository from "../repository/highlightRepository";

// Get all highlights for a user
export const getHighlightsByUserId = async (
  userId: number
): Promise<HighlightDTO[]> => {
  try {
    const highlights = await highlightRepository.findAllByUserId(userId);

    return highlights.map((highlight) => ({
      id: highlight.id,
      userId: highlight.user_id,
      verseId: highlight.verse_id.toString(),
      color: highlight.color,
      createdAt: highlight.created_at.toISOString(),
      updatedAt: highlight.updated_at.toISOString(),
    }));
  } catch (error) {
    throw new APIError(
      `Failed to fetch highlights: ${(error as Error).message}`
    );
  }
};

// Get a specific highlight by ID
export const getHighlightById = async (
  id: number
): Promise<HighlightDTO | null> => {
  try {
    const highlight = await highlightRepository.findById(id);

    if (!highlight) {
      return null;
    }

    return {
      id: highlight.id,
      userId: highlight.user_id,
      verseId: highlight.verse_id.toString(),
      color: highlight.color,
      createdAt: highlight.created_at.toISOString(),
      updatedAt: highlight.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(
      `Failed to fetch highlight: ${(error as Error).message}`
    );
  }
};

// Create a new highlight
export const createHighlight = async (
  highlightData: CreateHighlightDTO
): Promise<HighlightDTO> => {
  try {
    // Check if the user already has a highlight for this verse
    const existingHighlight = await highlightRepository.findByUserAndVerse(
      highlightData.userId,
      parseInt(highlightData.verseId)
    );

    if (existingHighlight) {
      // If it exists, update the color instead
      const [_, updatedHighlights] = await highlightRepository.update(
        existingHighlight.id,
        {
          color: highlightData.color,
        }
      );

      const highlight = updatedHighlights[0];
      return {
        id: highlight.id,
        userId: highlight.user_id,
        verseId: highlight.verse_id.toString(),
        color: highlight.color,
        createdAt: highlight.created_at.toISOString(),
        updatedAt: highlight.updated_at.toISOString(),
      };
    }

    // Create new highlight if one doesn't exist
    const newHighlight = await highlightRepository.create({
      user_id: highlightData.userId,
      verse_id: parseInt(highlightData.verseId),
      color: highlightData.color,
    });

    return {
      id: newHighlight.id,
      userId: newHighlight.user_id,
      verseId: newHighlight.verse_id.toString(),
      color: newHighlight.color,
      createdAt: newHighlight.created_at.toISOString(),
      updatedAt: newHighlight.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(
      `Failed to create highlight: ${(error as Error).message}`
    );
  }
};

// Update a highlight
export const updateHighlight = async (
  id: number,
  highlightData: UpdateHighlightDTO
): Promise<HighlightDTO | null> => {
  try {
    const [affectedRows, updatedHighlights] = await highlightRepository.update(
      id,
      {
        color: highlightData.color,
      }
    );

    if (affectedRows === 0 || updatedHighlights.length === 0) {
      return null;
    }

    const highlight = updatedHighlights[0];
    return {
      id: highlight.id,
      userId: highlight.user_id,
      verseId: highlight.verse_id.toString(),
      color: highlight.color,
      createdAt: highlight.created_at.toISOString(),
      updatedAt: highlight.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(
      `Failed to update highlight: ${(error as Error).message}`
    );
  }
};

// Delete a highlight
export const deleteHighlight = async (id: number): Promise<boolean> => {
  try {
    const rowsDeleted = await highlightRepository.remove(id);
    return rowsDeleted > 0;
  } catch (error) {
    throw new APIError(
      `Failed to delete highlight: ${(error as Error).message}`
    );
  }
};
