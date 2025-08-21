import { Static, Type } from "@sinclair/typebox";

// Interfaces for Sequelize model
export interface BookmarkAttributes {
  id: number;
  userId: number;
  title: string;
  description?: string;
  reference?: string; // Bible verse reference
  content?: string; // The actual content being bookmarked
  category?: string; // e.g., "verse", "devotional", "prayer"
  tags?: string[]; // Array of tags
  createdAt: Date;
  updatedAt: Date;
}

export interface BookmarkCreationAttributes
  extends Omit<BookmarkAttributes, "id" | "createdAt" | "updatedAt"> {}

// Schema for creating a new bookmark
export const CreateBookmarkSchema = Type.Object({
  userId: Type.Union([Type.Number(), Type.String()]), // Accept both, convert to number in service
  title: Type.String(),
  description: Type.Optional(Type.String()),
  reference: Type.Optional(Type.String()),
  content: Type.Optional(Type.String()),
  category: Type.Optional(Type.String()),
  tags: Type.Optional(Type.Array(Type.String())),
});

// Schema for complete bookmark
export const BookmarkSchema = Type.Object({
  id: Type.Number(),
  userId: Type.Union([Type.Number(), Type.String()]),
  title: Type.String(),
  description: Type.Optional(Type.String()),
  reference: Type.Optional(Type.String()),
  content: Type.Optional(Type.String()),
  category: Type.Optional(Type.String()),
  tags: Type.Optional(Type.Array(Type.String())),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

// Schema for updating a bookmark
export const UpdateBookmarkSchema = Type.Object({
  title: Type.Optional(Type.String()),
  description: Type.Optional(Type.String()),
  reference: Type.Optional(Type.String()),
  content: Type.Optional(Type.String()),
  category: Type.Optional(Type.String()),
  tags: Type.Optional(Type.Array(Type.String())),
});

export type CreateBookmarkDTO = Static<typeof CreateBookmarkSchema>;
export type BookmarkDTO = Static<typeof BookmarkSchema>;
export type UpdateBookmarkDTO = Static<typeof UpdateBookmarkSchema>;
