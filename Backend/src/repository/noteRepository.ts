import Note from "../db/pg/models/notes";
import { NoteAttributes } from "../dto/note";
import { APIError } from "../utils/error/errors";
import KJVVerse from "../db/pg/models/KJV_verses";

export const findAllByUserId = async (userId: number): Promise<Note[]> => {
  try {
    return await Note.findAll({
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
      `Database error when finding notes for user ${userId}: ${
        (error as Error).message
      }`
    );
  }
};

export const findById = async (id: number): Promise<Note | null> => {
  try {
    return await Note.findByPk(id, {
      include: [
        {
          model: KJVVerse,
          attributes: ["id", "book_id", "chapter", "verse", "text"],
        },
      ],
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding note with ID ${id}: ${
        (error as Error).message
      }`
    );
  }
};

export const create = async (noteData: {
  user_id: number;
  verse_id: number;
  content: string;
}): Promise<Note> => {
  try {
    return await Note.create(noteData);
  } catch (error) {
    throw new APIError(
      `Database error when creating note: ${(error as Error).message}`
    );
  }
};

export const update = async (
  id: number,
  noteData: { content: string }
): Promise<[number, Note[]]> => {
  try {
    return await Note.update(noteData, {
      where: { id },
      returning: true,
    });
  } catch (error) {
    throw new APIError(
      `Database error when updating note ${id}: ${(error as Error).message}`
    );
  }
};

export const remove = async (id: number): Promise<number> => {
  try {
    return await Note.destroy({
      where: { id },
    });
  } catch (error) {
    throw new APIError(
      `Database error when deleting note ${id}: ${(error as Error).message}`
    );
  }
};

export const findByUserAndVerse = async (
  userId: number,
  verseId: number
): Promise<Note | null> => {
  try {
    return await Note.findOne({
      where: {
        user_id: userId,
        verse_id: verseId,
      },
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding note for user ${userId} and verse ${verseId}: ${
        (error as Error).message
      }`
    );
  }
};
