import { Static, Type } from "@sinclair/typebox";

// Firebase-compatible User Schema (no password field)
export const FirebaseUserSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  firebaseUid: Type.String(),
  email: Type.String({ format: "email" }),
  name: Type.String(),
  themePreference: Type.Optional(Type.String()),
  notificationsEnabled: Type.Optional(Type.Boolean()),
  verified: Type.Optional(Type.Boolean()),
  preferences: Type.Optional(Type.Object({})),
  prayers: Type.Optional(Type.Array(Type.Object({}))),
  studyGroups: Type.Optional(Type.Array(Type.Object({}))),
  created_at: Type.Optional(Type.String({ format: "date-time" })),
  updated_at: Type.Optional(Type.String({ format: "date-time" })),
});

// User preferences update schema
export const UserPreferencesSchema = Type.Object({
  themePreference: Type.Optional(Type.String()),
  notificationsEnabled: Type.Optional(Type.Boolean()),
  preferences: Type.Optional(Type.Object({})),
});

// Firebase sync data schema
export const FirebaseSyncSchema = Type.Object({
  displayName: Type.Optional(Type.String()),
});

export type FirebaseUserDTO = Static<typeof FirebaseUserSchema>;
export type UserPreferencesDTO = Static<typeof UserPreferencesSchema>;
export type FirebaseSyncDTO = Static<typeof FirebaseSyncSchema>;
