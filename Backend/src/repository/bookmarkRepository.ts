import Bookmark from "../db/pg/models/bookmarks";
import { APIError } from "../utils/error/errors";

export const findAllByUserId = async (
  userId: number | string
): Promise<Bookmark[]> => {
  try {
    // Convert string userId to number if needed
    const userIdNum = typeof userId === "string" ? parseInt(userId) : userId;

    return await Bookmark.findAll({
      where: { user_id: userIdNum },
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
    return await Bookmark.findByPk(id);
  } catch (error) {
    throw new APIError(
      `Database error when finding bookmark with ID ${id}: ${
        (error as Error).message
      }`
    );
  }
};

export const create = async (bookmarkData: {
  user_id: number | string;
  title: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
}): Promise<Bookmark> => {
  try {
    // Convert string userId to number if needed
    const userIdNum =
      typeof bookmarkData.user_id === "string"
        ? parseInt(bookmarkData.user_id)
        : bookmarkData.user_id;

    return await Bookmark.create({
      ...bookmarkData,
      user_id: userIdNum,
    });
  } catch (error) {
    throw new APIError(
      `Database error when creating bookmark: ${(error as Error).message}`
    );
  }
};

export const update = async (
  id: number,
  bookmarkData: {
    title?: string;
    description?: string;
    reference?: string;
    content?: string;
    category?: string;
    tags?: string[];
  }
): Promise<[number, Bookmark[]]> => {
  try {
    return await Bookmark.update(bookmarkData, {
      where: { id },
      returning: true,
    });
  } catch (error) {
    throw new APIError(
      `Database error when updating bookmark with ID ${id}: ${
        (error as Error).message
      }`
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
      `Database error when deleting bookmark with ID ${id}: ${
        (error as Error).message
      }`
    );
  }
};
