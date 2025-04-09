import { Static, Type } from "@sinclair/typebox";

// Interfaces for Sequelize model
export interface NoteAttributes {
  id: number;
  userId: number;
  verseId: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NoteCreationAttributes
  extends Omit<NoteAttributes, "id" | "createdAt" | "updatedAt"> {}

// Schema for creating a new note
export const CreateNoteSchema = Type.Object({
  userId: Type.Number(),
  verseId: Type.String(),
  content: Type.String(),
});

// Schema for complete note
export const NoteSchema = Type.Object({
  id: Type.Number(),
  userId: Type.Number(),
  verseId: Type.String(),
  content: Type.String(),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

// Schema for updating a note - only content can be updated
export const UpdateNoteSchema = Type.Object({
  content: Type.String(),
});

export type CreateNoteDTO = Static<typeof CreateNoteSchema>;
export type NoteDTO = Static<typeof NoteSchema>;
export type UpdateNoteDTO = Static<typeof UpdateNoteSchema>;
