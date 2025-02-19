import { Static, Type } from '@sinclair/typebox';

export const ScriptureSearchSchema = Type.Object({
  query: Type.String(),
});

export type ScriptureSearchDTO = Static<typeof ScriptureSearchSchema>;