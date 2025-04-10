import { Static, Type } from "@sinclair/typebox";

// Interfaces for Sequelize model
export interface DevotionalAttributes {
  id: number;
  title: string;
  content: string;
  userId: number;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface DevotionalCreationAttributes
  extends Omit<DevotionalAttributes, "id" | "createdAt" | "updatedAt"> {}

// Schema for creating a new devotional
export const CreateDevotionalSchema = Type.Object({
  title: Type.String(),
  content: Type.String(),
  userId: Type.Number(),
  date: Type.Optional(Type.String({ format: "date-time" })),
});

// Schema for complete devotional
export const DevotionalSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  title: Type.String(),
  content: Type.String(),
  userId: Type.Number(),
  createdAt: Type.Optional(Type.String({ format: "date-time" })),
  updatedAt: Type.Optional(Type.String({ format: "date-time" })),
});

export type CreateDevotionalDTO = Static<typeof CreateDevotionalSchema>;
export type DevotionalDTO = Static<typeof DevotionalSchema>;
