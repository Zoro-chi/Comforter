import { Static, Type } from '@sinclair/typebox';

export const BookSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  abbreviation: Type.String(),
});

export type BookDTO = Static<typeof BookSchema>;