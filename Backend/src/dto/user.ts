import { Static, Type } from "@sinclair/typebox";

export const UserProfileSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  email: Type.String({ format: "email" }),
  password: Type.String(),
  name: Type.String(),
  verified: Type.Optional(Type.Boolean()),
  verificationCode: Type.Optional(Type.String()),
  preferences: Type.Optional(
    Type.Array(
      Type.Object({
        key: Type.String(),
        value: Type.Any(),
      })
    )
  ),
  prayers: Type.Optional(
    Type.Array(
      Type.Object({
        id: Type.String(),
        content: Type.String(),
        createdAt: Type.String({ format: "date-time" }),
      })
    )
  ),
  studyGroups: Type.Optional(
    Type.Array(
      Type.Object({
        id: Type.String(),
        name: Type.String(),
        description: Type.String(),
        members: Type.Array(Type.String()),
        createdAt: Type.String({ format: "date-time" }),
        updatedAt: Type.String({ format: "date-time" }),
      })
    )
  ),
  createdAt: Type.Optional(Type.String({ format: "date-time" })),
  updatedAt: Type.Optional(Type.String({ format: "date-time" })),
});

// Schema for profile updates (no password required)
export const UserProfileUpdateSchema = Type.Object({
  email: Type.Optional(Type.String({ format: "email" })),
  name: Type.Optional(Type.String()),
  verified: Type.Optional(Type.Boolean()),
  preferences: Type.Optional(
    Type.Array(
      Type.Object({
        key: Type.String(),
        value: Type.Any(),
      })
    )
  ),
});

export type UserDTO = Static<typeof UserProfileSchema>;
export type UserProfileUpdateDTO = Static<typeof UserProfileUpdateSchema>;
