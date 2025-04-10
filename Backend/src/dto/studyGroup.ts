import { Static, Type } from "@sinclair/typebox";

// Schema for creating a new study group
export const CreateStudyGroupSchema = Type.Object({
  name: Type.String(),
  description: Type.String(),
  members: Type.Optional(Type.Array(Type.String())),
});

// Full schema including auto-generated fields
export const StudyGroupSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  userId: Type.Optional(Type.Number()),
  name: Type.String(),
  description: Type.String(),
  members: Type.Optional(Type.Array(Type.String())),
  createdAt: Type.Optional(Type.String({ format: "date-time" })),
  updatedAt: Type.Optional(Type.String({ format: "date-time" })),
});

export type CreateStudyGroupDTO = Static<typeof CreateStudyGroupSchema>;
export type StudyGroupDTO = Static<typeof StudyGroupSchema>;
