import Highlight from "../db/pg/models/highlights";
import { HighlightAttributes } from "../dto/highlight";
import { APIError } from "../utils/error/errors";
import KJVVerse from "../db/pg/models/KJV_verses";

export const findAllByUserId = async (userId: number): Promise<Highlight[]> => {
  try {
    return await Highlight.findAll({
      where: { user_id: userId },
      include: [
        {
          model: KJVVerse,
          attributes: ["id", "book_id", "chapter", "verse", "text"],
        },
      ],
      order: [["updated_at", "DESC"]],
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding highlights for user ${userId}: ${
        (error as Error).message
      }`
    );
  }
};

export const findById = async (id: number): Promise<Highlight | null> => {
  try {
    return await Highlight.findByPk(id, {
      include: [
        {
          model: KJVVerse,
          attributes: ["id", "book_id", "chapter", "verse", "text"],
        },
      ],
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding highlight with ID ${id}: ${
        (error as Error).message
      }`
    );
  }
};

export const create = async (highlightData: {
  user_id: number;
  verse_id: number;
  color: string;
}): Promise<Highlight> => {
  try {
    return await Highlight.create(highlightData);
  } catch (error) {
    throw new APIError(
      `Database error when creating highlight: $${(error as Error).message}`
    );
  }
};

export const update = async (
  id: number,
  highlightData: { color: string }
): Promise<[number, Highlight[]]> => {
  try {
    return await Highlight.update(highlightData, {
      where: { id },
      returning: true,
    });
  } catch (error) {
    throw new APIError(
      `Database error when updating highlight ${id}: ${
        (error as Error).message
      }`
    );
  }
};

export const remove = async (id: number): Promise<number> => {
  try {
    return await Highlight.destroy({
      where: { id },
    });
  } catch (error) {
    throw new APIError(
      `Database error when deleting highlight ${id}: ${
        (error as Error).message
      }`
    );
  }
};

export const findByUserAndVerse = async (
  userId: number,
  verseId: number
): Promise<Highlight | null> => {
  try {
    return await Highlight.findOne({
      where: {
        user_id: userId,
        verse_id: verseId,
      },
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding highlight for user ${userId} and verse ${verseId}: ${
        (error as Error).message
      }`
    );
  }
};
