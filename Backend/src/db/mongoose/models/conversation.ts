import { Schema, model, Document } from "mongoose";

export interface IChatMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  message_type: string;
  metadata?: {
    tool_calls?: any[];
    tool_call_id?: string;
    timestamp?: Date;
    ai_response_time?: number;
    [key: string]: any;
  };
  created_at: Date;
}

export interface IConversation extends Document {
  user_id: number; // Reference to PostgreSQL user
  title: string;
  messages: IChatMessage[];
  created_at: Date;
  updated_at: Date;
  last_message_at: Date;
  metadata: {
    total_messages: number;
    ai_agent_used?: string;
    conversation_type?: string;
    tags?: string[];
    [key: string]: any;
  };
}

const chatMessageSchema = new Schema<IChatMessage>({
  role: {
    type: String,
    enum: ["user", "assistant", "system", "tool"],
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  message_type: {
    type: String,
    default: "chat",
  },
  metadata: {
    type: Schema.Types.Mixed,
    default: {},
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
});

const conversationSchema = new Schema<IConversation>({
  user_id: {
    type: Number,
    required: true,
    index: true, // Index for efficient user queries
  },
  title: {
    type: String,
    required: true,
    default: "New Conversation",
  },
  messages: [chatMessageSchema],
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
  metadata: {
    total_messages: {
      type: Number,
      default: 0,
    },
    ai_agent_used: String,
    conversation_type: {
      type: String,
      default: "chat",
    },
    tags: [String],
    type: Schema.Types.Mixed,
    default: {},
  },
});

// Indexes for better performance
conversationSchema.index({ user_id: 1, created_at: -1 });
conversationSchema.index({ user_id: 1, last_message_at: -1 });
conversationSchema.index({ "messages.content": "text", title: "text" }); // Text search

// Pre-save middleware to update metadata
conversationSchema.pre("save", function (next) {
  this.updated_at = new Date();
  this.metadata.total_messages = this.messages.length;
  if (this.messages.length > 0) {
    this.last_message_at = this.messages[this.messages.length - 1].created_at;
  }
  next();
});

const Conversation = model<IConversation>("Conversation", conversationSchema);

export default Conversation;
