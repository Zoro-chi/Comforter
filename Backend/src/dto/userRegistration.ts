import { Static, Type } from '@sinclair/typebox';

export const UserRegisterSchema = Type.Object({
  username: Type.String(),
  email: Type.String({ format: 'email' }),
  password: Type.String(),
});

export type UserRegisterDTO = Static<typeof UserRegisterSchema>;