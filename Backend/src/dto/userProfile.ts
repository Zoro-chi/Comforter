import { Static, Type } from '@sinclair/typebox';

export const UserProfileSchema = Type.Object({
  id: Type.String(),
  username: Type.String(),
  email: Type.String({ format: 'email' }),
  createdAt: Type.Date(),
  updatedAt: Type.Date(),
});

export type UserProfileDTO = Static<typeof UserProfileSchema>;