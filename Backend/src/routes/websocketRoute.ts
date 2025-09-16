import express, { Request, Response } from "express";
import { logger } from "../utils/logger";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";
import { WebSocketService } from "../service/websocketService";

const router = express.Router();

// WebSocket service instance will be injected
let wsService: WebSocketService | null = null;

export const setWebSocketService = (service: WebSocketService) => {
  wsService = service;
};

/**
 * Get WebSocket connection status and statistics
 */
router.get(
  "/status",
  RequestAuthourizer,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!wsService) {
        return res.status(503).json({
          error: "WebSocket service not available",
          message: "WebSocket service is not initialized",
        });
      }

      const stats = {
        status: "active",
        connectionCount: wsService.getConnectionCount(),
        connectedUsers: wsService.getConnectedUsers(),
        timestamp: new Date().toISOString(),
      };

      // logger.info("WebSocket status requested", {
      //   userId: req.user?.id,
      //   stats,
      // });

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error("Error getting WebSocket status", {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to get WebSocket status",
      });
    }
  }
);

/**
 * Check if a specific user is connected via WebSocket
 */
router.get(
  "/user/:userId/connected",
  RequestAuthourizer,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId } = req.params;

      if (!wsService) {
        return res.status(503).json({
          error: "WebSocket service not available",
          message: "WebSocket service is not initialized",
        });
      }

      // Only allow users to check their own connection status or admins to check any user
      if (req.user?.id !== userId && !req.user?.roles?.includes("admin")) {
        return res.status(403).json({
          error: "Forbidden",
          message: "You can only check your own connection status",
        });
      }

      const isConnected = wsService.isUserConnected(userId);

      // logger.info("User connection status checked", {
      //   requesterId: req.user?.id,
      //   targetUserId: userId,
      //   isConnected,
      // });

      res.json({
        success: true,
        data: {
          userId,
          isConnected,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      // logger.error("Error checking user connection status", {
      //   userId: req.user?.id,
      //   targetUserId: req.params.userId,
      //   error: error instanceof Error ? error.message : "Unknown error",
      // });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to check user connection status",
      });
    }
  }
);

/**
 * Send a message to a specific user via WebSocket (admin only)
 */
router.post(
  "/send/:userId",
  RequestAuthourizer,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { userId } = req.params;
      const { message, type = "notification" } = req.body;

      if (!wsService) {
        return res.status(503).json({
          error: "WebSocket service not available",
          message: "WebSocket service is not initialized",
        });
      }

      // Only allow admins to send messages to users
      if (!req.user?.roles?.includes("admin")) {
        return res.status(403).json({
          error: "Forbidden",
          message: "Only administrators can send messages to users",
        });
      }

      if (!message) {
        return res.status(400).json({
          error: "Bad request",
          message: "Message content is required",
        });
      }

      const messagePayload = {
        type,
        message,
        from: "system",
        timestamp: new Date().toISOString(),
      };

      const sent = wsService.sendToUser(userId, messagePayload);

      // logger.info("Admin message sent via WebSocket", {
      //   adminId: req.user?.id,
      //   targetUserId: userId,
      //   messageType: type,
      //   sent,
      // });

      res.json({
        success: true,
        data: {
          sent,
          targetUserId: userId,
          messageType: type,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      logger.error("Error sending WebSocket message", {
        adminId: req.user?.id,
        targetUserId: req.params.userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to send message",
      });
    }
  }
);

/**
 * Broadcast a message to all connected users (admin only)
 */
router.post(
  "/broadcast",
  RequestAuthourizer,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { message, type = "announcement", excludeUserId } = req.body;

      if (!wsService) {
        return res.status(503).json({
          error: "WebSocket service not available",
          message: "WebSocket service is not initialized",
        });
      }

      // Only allow admins to broadcast messages
      if (!req.user?.roles?.includes("admin")) {
        return res.status(403).json({
          error: "Forbidden",
          message: "Only administrators can broadcast messages",
        });
      }

      if (!message) {
        return res.status(400).json({
          error: "Bad request",
          message: "Message content is required",
        });
      }

      const messagePayload = {
        type,
        message,
        from: "system",
        timestamp: new Date().toISOString(),
      };

      wsService.broadcast(messagePayload, excludeUserId);

      // logger.info("Admin broadcast sent via WebSocket", {
      //   adminId: req.user?.id,
      //   messageType: type,
      //   excludeUserId,
      //   connectionCount: wsService.getConnectionCount(),
      // });

      res.json({
        success: true,
        data: {
          messageType: type,
          connectionCount: wsService.getConnectionCount(),
          excludeUserId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      logger.error("Error broadcasting WebSocket message", {
        adminId: req.user?.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      res.status(500).json({
        error: "Internal server error",
        message: "Failed to broadcast message",
      });
    }
  }
);

/**
 * Get WebSocket connection health check
 */
router.get("/health", (req: Request, res: Response) => {
  try {
    if (!wsService) {
      return res.status(503).json({
        status: "unhealthy",
        service: "websocket",
        message: "WebSocket service not initialized",
        timestamp: new Date().toISOString(),
      });
    }

    res.json({
      status: "healthy",
      service: "websocket",
      connectionCount: wsService.getConnectionCount(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("WebSocket health check failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });

    res.status(500).json({
      status: "unhealthy",
      service: "websocket",
      message: "Health check failed",
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
