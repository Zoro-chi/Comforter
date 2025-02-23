import { Static, Type } from '@sinclair/typebox';

export const PrayerSchema = Type.Object({
  id: Type.String(),
  userId: Type.String(),
  content: Type.String(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});



export type PrayerDTO = Static<typeof PrayerSchema>;