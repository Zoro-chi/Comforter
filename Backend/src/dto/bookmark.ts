import { Static, Type } from "@sinclair/typebox";

// Interfaces for Sequelize model
export interface BookmarkAttributes {
  id: number;
  userId: number;
  verseId: string;
  chapterId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookmarkCreationAttributes
  extends Omit<BookmarkAttributes, "id" | "createdAt" | "updatedAt"> {}

// Schema for creating a new bookmark
export const CreateBookmarkSchema = Type.Object({
  userId: Type.Number(),
  verseId: Type.Optional(Type.String()),
  chapterId: Type.Optional(Type.String()),
  name: Type.String(),
});

// Schema for complete bookmark
export const BookmarkSchema = Type.Object({
  id: Type.Number(),
  userId: Type.Number(),
  verseId: Type.Optional(Type.String()),
  chapterId: Type.Optional(Type.String()),
  name: Type.String(),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

// Schema for updating a bookmark
export const UpdateBookmarkSchema = Type.Object({
  name: Type.String(),
});

export type CreateBookmarkDTO = Static<typeof CreateBookmarkSchema>;
export type BookmarkDTO = Static<typeof BookmarkSchema>;
export type UpdateBookmarkDTO = Static<typeof UpdateBookmarkSchema>;
