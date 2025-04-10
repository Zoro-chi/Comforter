import Bookmark from "../db/pg/models/bookmarks";
import { APIError } from "../utils/error/errors";
import KJVVerse from "../db/pg/models/KJV_verses";
import KJVChapter from "../db/pg/models/KJV_chapters";

export const findAllByUserId = async (userId: number): Promise<Bookmark[]> => {
  try {
    return await Bookmark.findAll({
      where: { user_id: userId },
      include: [
        {
          model: KJVVerse,
          attributes: ["id", "book_id", "chapter", "verse", "text"],
          required: false,
        },
        {
          model: KJVChapter,
          attributes: ["id", "book_id", "chapter_number"],
          required: false,
        },
      ],
      order: [["updated_at", "DESC"]],
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding bookmarks for user ${userId}: ${
        (error as Error).message
      }`
    );
  }
};

export const findById = async (id: number): Promise<Bookmark | null> => {
  try {
    return await Bookmark.findByPk(id, {
      include: [
        {
          model: KJVVerse,
          attributes: ["id", "book_id", "chapter", "verse", "text"],
          required: false,
        },
        {
          model: KJVChapter,
          attributes: ["id", "book_id", "chapter_number"],
          required: false,
        },
      ],
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding bookmark with ID ${id}: $${
        (error as Error).message
      }`
    );
  }
};

export const create = async (bookmarkData: {
  user_id: number;
  verse_id?: number | null;
  chapter_id?: number | null;
  name: string;
}): Promise<Bookmark> => {
  try {
    return await Bookmark.create(bookmarkData);
  } catch (error) {
    throw new APIError(
      `Database error when creating bookmark: ${(error as Error).message}`
    );
  }
};

export const update = async (
  id: number,
  bookmarkData: { name: string }
): Promise<[number, Bookmark[]]> => {
  try {
    return await Bookmark.update(bookmarkData, {
      where: { id },
      returning: true,
    });
  } catch (error) {
    throw new APIError(
      `Database error when updating bookmark ${id}: ${(error as Error).message}`
    );
  }
};

export const remove = async (id: number): Promise<number> => {
  try {
    return await Bookmark.destroy({
      where: { id },
    });
  } catch (error) {
    throw new APIError(
      `Database error when deleting bookmark ${id}: ${(error as Error).message}`
    );
  }
};

export const findByUserVerseAndChapter = async (
  userId: number,
  verseId?: number,
  chapterId?: number
): Promise<Bookmark | null> => {
  try {
    return await Bookmark.findOne({
      where: {
        user_id: userId,
        ...(verseId && { verse_id: verseId }),
        ...(chapterId && { chapter_id: chapterId }),
      },
    });
  } catch (error) {
    throw new APIError(
      `Database error when finding bookmark for user ${userId}: ${
        (error as Error).message
      }`
    );
  }
};
