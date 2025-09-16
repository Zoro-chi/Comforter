import { Router, Response } from "express";
import { AuthenticatedRequest, RequestAuthourizer } from "../middleware/auth";
import * as mongoConversationRepository from "../repository/mongoConversation";
import { logger } from "../utils/logger";
import { CreateConversationSchema } from "../dto";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const router = Router();
const ajv = new Ajv();
addFormats(ajv);

const validateCreateConversation = ajv.compile(CreateConversationSchema);

/**
 * Get all conversations for authenticated user
 */
router.get(
  "/",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const skip = (page - 1) * limit;

      const result =
        await mongoConversationRepository.findConversationsByUserId(
          userId,
          limit,
          skip
        );

      // logger.info("Conversations retrieved", {
      //   userId,
      //   count: result.total,
      //   page,
      //   limit,
      // });

      res.json({
        success: true,
        data: {
          conversations: result.conversations,
          pagination: {
            total: result.total,
            page,
            limit,
            totalPages: Math.ceil(result.total / limit),
          },
        },
      });
    } catch (error) {
      logger.error("Error retrieving conversations", {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to retrieve conversations",
      });
    }
  }
);

/**
 * Create a new conversation
 */
router.post(
  "/",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      if (!validateCreateConversation(req.body)) {
        return res.status(400).json({
          error: "Invalid request data",
          details: validateCreateConversation.errors,
        });
      }

      const conversation = await mongoConversationRepository.createConversation(
        userId,
        req.body
      );

      // logger.info("Conversation created", {
      //   userId,
      //   conversationId: conversation._id,
      //   title: conversation.title,
      // });

      res.status(201).json({
        success: true,
        data: conversation,
      });
    } catch (error) {
      logger.error("Error creating conversation", {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to create conversation",
      });
    }
  }
);

/**
 * Get recent conversations for user
 */
router.get(
  "/recent",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const limit = parseInt(req.query.limit as string) || 10;

      const conversations =
        await mongoConversationRepository.getRecentConversations(userId, limit);

      // logger.info("Recent conversations retrieved", {
      //   userId,
      //   count: conversations.length,
      //   limit,
      // });

      res.json({
        success: true,
        data: {
          conversations,
        },
      });
    } catch (error) {
      logger.error("Error retrieving recent conversations", {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to retrieve recent conversations",
      });
    }
  }
);

/**
 * Get a specific conversation with messages
 */
router.get(
  "/:conversationId",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const conversationId = req.params.conversationId;
      if (!conversationId) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      const conversation =
        await mongoConversationRepository.getConversationById(
          conversationId,
          userId
        );

      if (!conversation) {
        return res.status(404).json({
          error: "Conversation not found",
          message:
            "Conversation does not exist or you do not have access to it",
        });
      }

      // logger.info("Conversation retrieved", {
      //   userId,
      //   conversationId,
      //   messageCount: conversation.messages?.length || 0,
      // });

      res.json({
        success: true,
        data: conversation,
      });
    } catch (error) {
      logger.error("Error retrieving conversation", {
        userId: req.user?.id,
        conversationId: req.params.conversationId,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to retrieve conversation",
      });
    }
  }
);

/**
 * Update conversation title
 */
router.patch(
  "/:conversationId",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const conversationId = req.params.conversationId;
      if (!conversationId) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      const { title } = req.body;
      if (!title || typeof title !== "string") {
        return res
          .status(400)
          .json({ error: "Title is required and must be a string" });
      }

      // First check if user owns the conversation
      const existingConversation =
        await mongoConversationRepository.getConversationById(
          conversationId,
          userId
        );

      if (!existingConversation) {
        return res.status(404).json({
          error: "Conversation not found",
          message:
            "Conversation does not exist or you do not have access to it",
        });
      }

      const updatedConversation =
        await mongoConversationRepository.updateConversationTitle(
          conversationId,
          userId,
          title
        );

      // logger.info("Conversation updated", {
      //   userId,
      //   conversationId,
      //   newTitle: title,
      // });

      res.json({
        success: true,
        data: updatedConversation,
      });
    } catch (error) {
      logger.error("Error updating conversation", {
        userId: req.user?.id,
        conversationId: req.params.conversationId,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to update conversation",
      });
    }
  }
);

/**
 * Delete a conversation
 */
router.delete(
  "/:conversationId",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const conversationId = req.params.conversationId;
      if (!conversationId) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      // First check if user owns the conversation
      const existingConversation =
        await mongoConversationRepository.getConversationById(
          conversationId,
          userId
        );

      if (!existingConversation) {
        return res.status(404).json({
          error: "Conversation not found",
          message:
            "Conversation does not exist or you do not have access to it",
        });
      }

      const deleted = await mongoConversationRepository.deleteConversation(
        conversationId,
        userId
      );

      if (deleted) {
        // logger.info("Conversation deleted", {
        //   userId,
        //   conversationId,
        // });

        res.json({
          success: true,
          message: "Conversation deleted successfully",
        });
      } else {
        res.status(500).json({
          error: "Failed to delete conversation",
        });
      }
    } catch (error) {
      logger.error("Error deleting conversation", {
        userId: req.user?.id,
        conversationId: req.params.conversationId,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to delete conversation",
      });
    }
  }
);

/**
 * Get messages for a specific conversation
 */
router.get(
  "/:conversationId/messages",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const conversationId = req.params.conversationId;
      if (!conversationId) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      // Check if user owns the conversation
      const conversation =
        await mongoConversationRepository.getConversationById(
          conversationId,
          userId
        );

      if (!conversation) {
        return res.status(404).json({
          error: "Conversation not found",
          message:
            "Conversation does not exist or you do not have access to it",
        });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 100;
      const skip = (page - 1) * limit;

      // Get paginated messages from the conversation
      const messages = conversation.messages || [];
      const paginatedMessages = messages
        .sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )
        .slice(skip, skip + limit);

      // logger.info("Messages retrieved", {
      //   userId,
      //   conversationId,
      //   count: messages.length,
      //   page,
      //   limit,
      // });

      res.json({
        success: true,
        data: {
          messages: paginatedMessages,
          pagination: {
            total: messages.length,
            page,
            limit,
            totalPages: Math.ceil(messages.length / limit),
          },
        },
      });
    } catch (error) {
      logger.error("Error retrieving messages", {
        userId: req.user?.id,
        conversationId: req.params.conversationId,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to retrieve messages",
      });
    }
  }
);

/**
 * Get recent conversations for user
 */
router.get(
  "/recent",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const limit = parseInt(req.query.limit as string) || 10;

      const conversations =
        await mongoConversationRepository.getRecentConversations(userId, limit);

      // logger.info("Recent conversations retrieved", {
      //   userId,
      //   count: conversations.length,
      //   limit,
      // });

      res.json({
        success: true,
        data: {
          conversations,
        },
      });
    } catch (error) {
      logger.error("Error retrieving recent conversations", {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to retrieve recent conversations",
      });
    }
  }
);

/**
 * Search conversations by content
 */
router.get(
  "/search/:query",
  RequestAuthourizer,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const query = req.params.query;
      if (!query || query.trim().length === 0) {
        return res.status(400).json({ error: "Search query is required" });
      }

      const limit = parseInt(req.query.limit as string) || 20;

      const conversations =
        await mongoConversationRepository.searchConversations(
          userId,
          query,
          limit
        );

      // logger.info("Conversations searched", {
      //   userId,
      //   query,
      //   resultCount: conversations.length,
      // });

      res.json({
        success: true,
        data: {
          conversations,
          query,
        },
      });
    } catch (error) {
      logger.error("Error searching conversations", {
        userId: req.user?.id,
        query: req.params.query,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to search conversations",
      });
    }
  }
);

export default router;
