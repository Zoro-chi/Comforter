import { WebSocket } from "ws";
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger";

export interface WSAuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  roles?: string[];
}

export interface WSConnectionContext {
  user: WSAuthenticatedUser;
  token: string;
  connectionId: string;
  connectedAt: Date;
}

/**
 * WebSocket authentication utilities
 */
export class WSAuthMiddleware {
  /**
   * Validate JWT token for WebSocket connections
   */
  static validateToken(token: string): WSAuthenticatedUser | null {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

      if (!decoded.id && !decoded.user_id) {
        logger.warn("WebSocket token missing user identification");
        return null;
      }

      return {
        id: decoded.id || decoded.user_id,
        email: decoded.email,
        name: decoded.name,
        roles: decoded.roles || ["user"],
      };
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        // logger.info("WebSocket token expired");
      } else {
        logger.warn("WebSocket token validation failed", {
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
      return null;
    }
  }

  /**
   * Create connection context for authenticated WebSocket
   */
  static createConnectionContext(
    user: WSAuthenticatedUser,
    token: string
  ): WSConnectionContext {
    return {
      user,
      token,
      connectionId: `ws_${user.id}_${Date.now()}`,
      connectedAt: new Date(),
    };
  }

  /**
   * Validate message format and content
   */
  static validateMessage(message: any): { isValid: boolean; error?: string } {
    if (!message || typeof message !== "object") {
      return { isValid: false, error: "Message must be a valid JSON object" };
    }

    if (!message.type) {
      return { isValid: false, error: "Message type is required" };
    }

    // Validate common message types
    switch (message.type) {
      case "chat":
        if (!message.content || typeof message.content !== "string") {
          return { isValid: false, error: "Chat message content is required" };
        }
        if (message.content.length > 4000) {
          return {
            isValid: false,
            error: "Message content too long (max 4000 characters)",
          };
        }
        break;

      case "typing":
        if (typeof message.isTyping !== "boolean") {
          return { isValid: false, error: "Typing indicator must be boolean" };
        }
        break;

      case "ping":
        // Ping messages are always valid
        break;

      default:
        // Allow custom message types but warn about unknown types
        logger.debug("Unknown WebSocket message type", { type: message.type });
    }

    return { isValid: true };
  }

  /**
   * Rate limiting for WebSocket messages
   */
  static createRateLimiter(maxMessages: number = 60, windowMs: number = 60000) {
    const userMessageCounts = new Map<
      string,
      { count: number; resetTime: number }
    >();

    return {
      checkRateLimit: (userId: string): boolean => {
        const now = Date.now();
        const userLimit = userMessageCounts.get(userId);

        if (!userLimit || now > userLimit.resetTime) {
          // Reset or initialize rate limit
          userMessageCounts.set(userId, {
            count: 1,
            resetTime: now + windowMs,
          });
          return true;
        }

        if (userLimit.count >= maxMessages) {
          logger.warn("WebSocket rate limit exceeded", {
            userId,
            count: userLimit.count,
            maxMessages,
          });
          return false;
        }

        userLimit.count++;
        return true;
      },

      cleanup: () => {
        const now = Date.now();
        for (const [userId, limit] of userMessageCounts.entries()) {
          if (now > limit.resetTime) {
            userMessageCounts.delete(userId);
          }
        }
      },
    };
  }

  /**
   * Enhanced error handling for WebSocket connections
   */
  static handleWSError(
    ws: WebSocket,
    error: Error,
    context?: WSConnectionContext
  ): void {
    logger.error("WebSocket error occurred", {
      userId: context?.user?.id,
      connectionId: context?.connectionId,
      error: error.message,
      stack: error.stack,
    });

    // Send error message to client if connection is still open
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "An error occurred",
            timestamp: new Date().toISOString(),
            // Don't expose internal error details to client
          })
        );
      } catch (sendError) {
        logger.error("Failed to send error message to WebSocket client", {
          userId: context?.user?.id,
          error:
            sendError instanceof Error ? sendError.message : "Unknown error",
        });
      }
    }
  }

  /**
   * Create standardized WebSocket response messages
   */
  static createResponse(type: string, data: any = {}, success: boolean = true) {
    return {
      type,
      success,
      timestamp: new Date().toISOString(),
      ...data,
    };
  }

  /**
   * Create error response for WebSocket
   */
  static createErrorResponse(message: string, code?: string, details?: any) {
    return this.createResponse(
      "error",
      {
        message,
        code,
        details,
      },
      false
    );
  }

  /**
   * Create success response for WebSocket
   */
  static createSuccessResponse(type: string, data: any = {}) {
    return this.createResponse(type, data, true);
  }
}

/**
 * WebSocket connection manager for tracking active connections
 */
export class WSConnectionManager {
  private connections = new Map<
    string,
    {
      ws: WebSocket;
      context: WSConnectionContext;
      lastActivity: Date;
    }
  >();

  addConnection(ws: WebSocket, context: WSConnectionContext): void {
    this.connections.set(context.user.id, {
      ws,
      context,
      lastActivity: new Date(),
    });

    // logger.info("WebSocket connection added to manager", {
    //   userId: context.user.id,
    //   connectionId: context.connectionId,
    //   totalConnections: this.connections.size,
    // });
  }

  removeConnection(userId: string): void {
    const connection = this.connections.get(userId);
    if (connection) {
      this.connections.delete(userId);

      // logger.info("WebSocket connection removed from manager", {
      //   userId,
      //   connectionId: connection.context.connectionId,
      //   totalConnections: this.connections.size,
      // });
    }
  }

  getConnection(userId: string) {
    return this.connections.get(userId);
  }

  updateActivity(userId: string): void {
    const connection = this.connections.get(userId);
    if (connection) {
      connection.lastActivity = new Date();
    }
  }

  getActiveConnections(): Array<{
    userId: string;
    context: WSConnectionContext;
  }> {
    return Array.from(this.connections.entries()).map(([userId, conn]) => ({
      userId,
      context: conn.context,
    }));
  }

  getConnectionCount(): number {
    return this.connections.size;
  }

  broadcast(message: any, excludeUserId?: string): void {
    const messageStr = JSON.stringify(message);

    this.connections.forEach((connection, userId) => {
      if (
        userId !== excludeUserId &&
        connection.ws.readyState === WebSocket.OPEN
      ) {
        try {
          connection.ws.send(messageStr);
          this.updateActivity(userId);
        } catch (error) {
          logger.error("Failed to broadcast message to user", {
            userId,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }
    });
  }

  sendToUser(userId: string, message: any): boolean {
    const connection = this.connections.get(userId);

    if (connection && connection.ws.readyState === WebSocket.OPEN) {
      try {
        connection.ws.send(JSON.stringify(message));
        this.updateActivity(userId);
        return true;
      } catch (error) {
        logger.error("Failed to send message to user", {
          userId,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return false;
  }

  cleanup(): void {
    this.connections.clear();
    // logger.info("WebSocket connection manager cleaned up");
  }
}
