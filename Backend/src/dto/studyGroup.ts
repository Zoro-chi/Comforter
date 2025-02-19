import { Static, Type } from '@sinclair/typebox';

export const StudyGroupSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  description: Type.String(),
  members: Type.Array(Type.String()),
  createdAt: Type.String({ format: 'date-time' }),
  updatedAt: Type.String({ format: 'date-time' }),
});

export type StudyGroupDTO = Static<typeof StudyGroupSchema>;