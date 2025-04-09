import { Static, Type } from "@sinclair/typebox";

// Interfaces for Sequelize model
export interface HighlightAttributes {
  id: number;
  userId: number;
  verseId: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface HighlightCreationAttributes
  extends Omit<HighlightAttributes, "id" | "createdAt" | "updatedAt"> {}

// Schema for creating a new highlight
export const CreateHighlightSchema = Type.Object({
  userId: Type.Number(),
  verseId: Type.String(),
  color: Type.String(),
});

// Schema for complete highlight
export const HighlightSchema = Type.Object({
  id: Type.Number(),
  userId: Type.Number(),
  verseId: Type.String(),
  color: Type.String(),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

// Schema for updating a highlight - only color can be updated
export const UpdateHighlightSchema = Type.Object({
  color: Type.String(),
});

export type CreateHighlightDTO = Static<typeof CreateHighlightSchema>;
export type HighlightDTO = Static<typeof HighlightSchema>;
export type UpdateHighlightDTO = Static<typeof UpdateHighlightSchema>;
