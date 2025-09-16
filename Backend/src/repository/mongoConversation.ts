// @ts-nocheck
import {
  Conversation,
  IConversation,
  IChatMessage,
} from "../db/mongoose/models/conversation";
import { ConversationDTO, CreateConversationDTO, ChatMessageDTO } from "../dto";
import { logger } from "../utils/logger";

export const createConversation = async (
  userId: number,
  conversationData: CreateConversationDTO
): Promise<IConversation> => {
  try {
    const conversation = new Conversation({
      user_id: userId,
      title: conversationData.title || "New Conversation",
      messages: [],
      metadata: {
        total_messages: 0,
        conversation_type: "chat",
        tags: [],
      },
    });

    await conversation.save();
    // logger.info("Conversation created in MongoDB", {
    //   conversationId: conversation._id,
    //   userId,
    // });

    return conversation as IConversation;
  } catch (error) {
    logger.error("Error creating conversation in MongoDB", {
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const findConversationsByUserId = async (
  userId: number,
  limit: number = 50,
  skip: number = 0
): Promise<{ conversations: IConversation[]; total: number }> => {
  try {
    const [conversations, total] = await Promise.all([
      Conversation.find({ user_id: userId })
        .sort({ last_message_at: -1 })
        .limit(limit)
        .skip(skip)
        .select("-messages") // Exclude messages for list view
        .exec(),
      Conversation.countDocuments({ user_id: userId }),
    ]);

    return { conversations, total };
  } catch (error) {
    logger.error("Error finding conversations by user ID", {
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const getConversationById = async (
  conversationId: string,
  userId: number
): Promise<IConversation | null> => {
  try {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      user_id: userId,
    }).exec();

    return conversation;
  } catch (error) {
    logger.error("Error getting conversation by ID", {
      conversationId,
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const addMessageToConversation = async (
  conversationId: string,
  userId: number,
  messageData: {
    role: "user" | "assistant" | "system" | "tool";
    content: string;
    message_type?: string;
    metadata?: any;
  }
): Promise<IConversation | null> => {
  try {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      user_id: userId,
    });

    if (!conversation) {
      return null;
    }

    const newMessage: IChatMessage = {
      role: messageData.role,
      content: messageData.content,
      message_type: messageData.message_type || "chat",
      metadata: messageData.metadata || {},
      created_at: new Date(),
    };

    conversation.messages.push(newMessage);
    await conversation.save(); // Pre-save middleware will update metadata

    // logger.info("Message added to conversation", {
    //   conversationId,
    //   userId,
    //   messageRole: messageData.role,
    //   totalMessages: conversation.messages.length,
    // });

    return conversation;
  } catch (error) {
    logger.error("Error adding message to conversation", {
      conversationId,
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const updateConversationTitle = async (
  conversationId: string,
  userId: number,
  title: string
): Promise<IConversation | null> => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: conversationId, user_id: userId },
      { title, updated_at: new Date() },
      { new: true }
    ).exec();

    if (conversation) {
      // logger.info("Conversation title updated", {
      //   conversationId,
      //   userId,
      //   newTitle: title,
      // });
    }

    return conversation;
  } catch (error) {
    logger.error("Error updating conversation title", {
      conversationId,
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const deleteConversation = async (
  conversationId: string,
  userId: number
): Promise<boolean> => {
  try {
    const result = await Conversation.deleteOne({
      _id: conversationId,
      user_id: userId,
    }).exec();

    const deleted = result.deletedCount > 0;
    if (deleted) {
      // logger.info("Conversation deleted", {
      //   conversationId,
      //   userId,
      // });
    }

    return deleted;
  } catch (error) {
    logger.error("Error deleting conversation", {
      conversationId,
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const searchConversations = async (
  userId: number,
  query: string,
  limit: number = 20
): Promise<IConversation[]> => {
  try {
    const conversations = await Conversation.find({
      user_id: userId,
      $text: { $search: query },
    })
      .sort({ score: { $meta: "textScore" }, last_message_at: -1 })
      .limit(limit)
      .select("-messages") // Exclude messages for search results
      .exec();

    // logger.info("Conversations searched", {
    //   userId,
    //   query,
    //   resultCount: conversations.length,
    // });

    return conversations;
  } catch (error) {
    logger.error("Error searching conversations", {
      userId,
      query,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

export const getRecentConversations = async (
  userId: number,
  limit: number = 10
): Promise<IConversation[]> => {
  try {
    const conversations = await Conversation.find({ user_id: userId })
      .sort({ last_message_at: -1 })
      .limit(limit)
      .select("_id title last_message_at metadata.total_messages")
      .exec();

    return conversations;
  } catch (error) {
    logger.error("Error getting recent conversations", {
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};

// For WebSocket service - find or create conversation
export const findOrCreateConversation = async (
  userId: number,
  conversationId?: string
): Promise<IConversation> => {
  try {
    if (conversationId) {
      const existing = await getConversationById(conversationId, userId);
      if (existing) {
        return existing;
      }
    }

    // Create new conversation
    return await createConversation(userId, { title: "New Chat" });
  } catch (error) {
    logger.error("Error finding or creating conversation", {
      userId,
      conversationId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
};
