import { Static, Type } from '@sinclair/typebox';

export const UserLoginSchema = Type.Object({
  email: Type.String({ format: 'email' }),
  password: Type.String(),
});

export type UserLoginDTO = Static<typeof UserLoginSchema>;