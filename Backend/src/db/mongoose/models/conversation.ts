import { Schema, model, Document } from "mongoose";

export interface IChatMessage {
  role: string;
  content: string;
  message_type: string;
  metadata?: any;
  created_at: Date;
}

export interface IConversation extends Document {
  user_id: number;
  title: string;
  messages: IChatMessage[];
  created_at: Date;
  updated_at: Date;
  last_message_at: Date;
  metadata: any;
}

// @ts-ignore
const conversationSchema = new Schema({
  user_id: {
    type: Number,
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    default: "New Conversation",
  },
  messages: [
    {
      role: String,
      content: String,
      message_type: { type: String, default: "chat" },
      metadata: Object,
      created_at: { type: Date, default: Date.now },
    },
  ],
  created_at: {
    type: Date,
    default: Date.now,
  },
  updated_at: {
    type: Date,
    default: Date.now,
  },
  last_message_at: {
    type: Date,
    default: Date.now,
  },
  metadata: Object,
});

// Indexes for better performance
conversationSchema.index({ user_id: 1, created_at: -1 });
conversationSchema.index({ user_id: 1, last_message_at: -1 });

// Pre-save middleware to update metadata
conversationSchema.pre("save", function (next) {
  this.updated_at = new Date();
  if (this.messages && this.messages.length > 0) {
    this.last_message_at = this.messages[this.messages.length - 1].created_at;
  }
  next();
});

// @ts-ignore
export const Conversation = model("Conversation", conversationSchema);
