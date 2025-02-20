import { Static, Type } from '@sinclair/typebox';

export const ChapterSchema = Type.Object({
  id: Type.String(),
  book_id: Type.String(),
  chapter_number: Type.Number(),
});

export type ChapterDTO = Static<typeof ChapterSchema>;