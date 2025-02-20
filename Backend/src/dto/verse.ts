import { Static, Type } from '@sinclair/typebox';

export const VerseSchema = Type.Object({
  id: Type.String(),
  chapter_id: Type.String(),
  verse_number: Type.Number(),
  text: Type.String(),
});

export type VerseDTO = Static<typeof VerseSchema>;