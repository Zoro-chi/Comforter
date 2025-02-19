import { Static, Type } from '@sinclair/typebox';

export const PrayerRequestSchema = Type.Object({
  userId: Type.String(),
  request: Type.String(),
});

export type PrayerRequestDTO = Static<typeof PrayerRequestSchema>;