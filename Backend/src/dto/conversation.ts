import { Static, Type } from "@sinclair/typebox";

// Schema for creating a new conversation
export const CreateConversationSchema = Type.Object({
  title: Type.Optional(Type.String()),
});

// Full conversation schema
export const ConversationSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  user_id: Type.Optional(Type.Number()),
  title: Type.String(),
  created_at: Type.Optional(Type.String({ format: "date-time" })),
  updated_at: Type.Optional(Type.String({ format: "date-time" })),
  last_message_at: Type.Optional(Type.String({ format: "date-time" })),
});

// Schema for chat message
export const ChatMessageSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  conversation_id: Type.Number(),
  user_id: Type.Optional(Type.Number()),
  role: Type.Union([
    Type.Literal("user"),
    Type.Literal("assistant"),
    Type.Literal("system"),
    Type.Literal("tool"),
  ]),
  content: Type.String(),
  message_type: Type.Optional(Type.String()),
  metadata: Type.Optional(Type.Object({})),
  created_at: Type.Optional(Type.String({ format: "date-time" })),
  updated_at: Type.Optional(Type.String({ format: "date-time" })),
});

// Schema for creating a new chat message
export const CreateChatMessageSchema = Type.Object({
  conversation_id: Type.Number(),
  role: Type.Union([
    Type.Literal("user"),
    Type.Literal("assistant"),
    Type.Literal("system"),
    Type.Literal("tool"),
  ]),
  content: Type.String(),
  message_type: Type.Optional(Type.String()),
  metadata: Type.Optional(Type.Object({})),
});

// Schema for conversation with messages
export const ConversationWithMessagesSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  user_id: Type.Optional(Type.Number()),
  title: Type.String(),
  created_at: Type.Optional(Type.String({ format: "date-time" })),
  updated_at: Type.Optional(Type.String({ format: "date-time" })),
  last_message_at: Type.Optional(Type.String({ format: "date-time" })),
  messages: Type.Optional(Type.Array(ChatMessageSchema)),
});

export type CreateConversationDTO = Static<typeof CreateConversationSchema>;
export type ConversationDTO = Static<typeof ConversationSchema>;
export type ChatMessageDTO = Static<typeof ChatMessageSchema>;
export type CreateChatMessageDTO = Static<typeof CreateChatMessageSchema>;
export type ConversationWithMessagesDTO = Static<
  typeof ConversationWithMessagesSchema
>;
