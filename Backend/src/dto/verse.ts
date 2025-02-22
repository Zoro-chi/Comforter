import { Static, Type } from '@sinclair/typebox';

export const VerseSchema = Type.Object({
  id: Type.String(),
  book_id: Type.String(),
  chapter: Type.Number(),
  verse: Type.Number(),
  text: Type.String(),
});

export type VerseDTO = Static<typeof VerseSchema>;