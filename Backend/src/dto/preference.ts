import { Static, Type } from '@sinclair/typebox';

export const PreferenceSchema = Type.Array(Type.Object({
  key: Type.String(),
  value: Type.Any(),
}));

export type PreferenceDTO = Static<typeof PreferenceSchema>;