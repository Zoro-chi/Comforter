import { Static, Type } from "@sinclair/typebox";

// Interface for PersonalizedDevotional model
export interface PersonalizedDevotionalAttributes {
  id: number;
  userId: string;
  date: string; // YYYY-MM-DD format
  title: string;
  content: string;
  anchor_verse: string;
  daily_theme: string;
  action_step: string;
  reflection_question: string;
  user_preferences?: any;
  generation_timestamp: string;
  // Video metadata fields
  video_id?: string;
  video_title?: string;
  video_url?: string;
  video_thumbnail?: string;
  video_channel_title?: string;
  video_description?: string;
  video_meta?: any;
  video?: {
    videoId: string;
    title: string;
    url: string;
    thumbnail?: string;
    channelTitle?: string;
    channelThumbnail?: string;
    description?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePersonalizedDevotionalAttributes
  extends Omit<
    PersonalizedDevotionalAttributes,
    "id" | "createdAt" | "updatedAt"
  > {}

// Schema for creating a new personalized devotional
export const CreatePersonalizedDevotionalSchema = Type.Object({
  userId: Type.String(),
  date: Type.String(), // YYYY-MM-DD format
  title: Type.String(),
  content: Type.String(),
  anchor_verse: Type.String(),
  daily_theme: Type.String(),
  action_step: Type.String(),
  reflection_question: Type.String(),
  user_preferences: Type.Optional(Type.Any()),
  generation_timestamp: Type.String({ format: "date-time" }),
  // Video metadata (optional)
  video: Type.Optional(
    Type.Object({
      videoId: Type.String(),
      title: Type.String(),
      url: Type.String(),
      thumbnail: Type.Optional(Type.String()),
      channelTitle: Type.Optional(Type.String()),
      channelThumbnail: Type.Optional(Type.String()),
      description: Type.Optional(Type.String()),
    })
  ),
});

// Schema for complete personalized devotional
export const PersonalizedDevotionalSchema = Type.Object({
  id: Type.Optional(Type.Number()),
  userId: Type.String(),
  date: Type.String(),
  title: Type.String(),
  content: Type.String(),
  anchor_verse: Type.String(),
  daily_theme: Type.String(),
  action_step: Type.String(),
  reflection_question: Type.String(),
  user_preferences: Type.Optional(Type.Any()),
  generation_timestamp: Type.String({ format: "date-time" }),
  // Video metadata (optional)
  video: Type.Optional(
    Type.Object({
      videoId: Type.String(),
      title: Type.String(),
      url: Type.String(),
      thumbnail: Type.Optional(Type.String()),
      channelTitle: Type.Optional(Type.String()),
      channelThumbnail: Type.Optional(Type.String()),
      description: Type.Optional(Type.String()),
    })
  ),
  createdAt: Type.Optional(Type.String({ format: "date-time" })),
  updatedAt: Type.Optional(Type.String({ format: "date-time" })),
});

// Type exports
export type PersonalizedDevotionalDTO = Static<
  typeof PersonalizedDevotionalSchema
>;
export type CreatePersonalizedDevotionalDTO = Static<
  typeof CreatePersonalizedDevotionalSchema
>;
