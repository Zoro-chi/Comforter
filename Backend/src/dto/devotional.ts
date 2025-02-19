import { Static, Type } from '@sinclair/typebox';

export const DevotionalSchema = Type.Object({
  id: Type.String(),
  title: Type.String(),
  content: Type.String(),
  createdAt: Type.String({ format: 'date-time' }),
  updatedAt: Type.String({ format: 'date-time' }),
});

export type DevotionalDTO = Static<typeof DevotionalSchema>;