import { Static, Type } from '@sinclair/typebox';

// Define the schema
export const BookSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  abbreviation: Type.String(),
  translation: Type.Optional(Type.String())
});

// Export the type based on the schema
export type BookDTO = Static<typeof BookSchema>;