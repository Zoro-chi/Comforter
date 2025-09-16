import { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger";
import { URL } from "url";
import * as mongoConversationRepository from "../repository/mongoConversation";

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  userEmail?: string;
  isAlive?: boolean;
  aiServiceWs?: WebSocket;
  currentConversationId?: string; // MongoDB ObjectId as string
}

interface ConnectionInfo {
  userId: string;
  userEmail: string;
  token: string;
}

export class WebSocketService {
  private wss: WebSocketServer;
  private connections: Map<string, AuthenticatedWebSocket> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private aiServiceUrl: string;

  constructor(server: HttpServer) {
    this.aiServiceUrl = process.env.AI_SERVICE_URL || "http://localhost:8888";

    // Create WebSocket server
    this.wss = new WebSocketServer({
      server,
      path: "/ws/chat",
      verifyClient: this.verifyClient.bind(this),
    });

    this.initialize();
  }

  private initialize(): void {
    this.wss.on("connection", this.handleConnection.bind(this));
    this.startHeartbeat();

    // logger.info("WebSocket service initialized", {
    //   path: "/ws/chat",
    //   aiServiceUrl: this.aiServiceUrl,
    // });
  }

  private verifyClient(info: any): boolean {
    try {
      const url = new URL(info.req.url, `http://${info.req.headers.host}`);
      const token = url.searchParams.get("token");

      if (!token) {
        logger.warn("WebSocket connection rejected: No token provided");
        return false;
      }

      // Verify JWT token
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

      if (!decoded.id && !decoded.user_id) {
        logger.warn("WebSocket connection rejected: Invalid token format");
        return false;
      }

      // Store connection info for later use
      info.req.connectionInfo = {
        userId: decoded.id || decoded.user_id,
        userEmail: decoded.email,
        token,
      } as ConnectionInfo;

      // logger.info("WebSocket connection verified", {
      //   userId: info.req.connectionInfo.userId,
      // });

      return true;
    } catch (error) {
      logger.warn("WebSocket connection rejected: Token verification failed", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return false;
    }
  }

  private handleConnection(ws: AuthenticatedWebSocket, req: any): void {
    const connectionInfo: ConnectionInfo = req.connectionInfo;

    // Set up authenticated WebSocket
    ws.userId = connectionInfo.userId;
    ws.userEmail = connectionInfo.userEmail;
    ws.isAlive = true;

    // Store connection
    this.connections.set(connectionInfo.userId, ws);

    // logger.info("WebSocket client connected", {
    //   userId: connectionInfo.userId,
    //   totalConnections: this.connections.size,
    // });

    // Set up message handler immediately (not dependent on AI service connection)
    this.setupMessageHandler(ws, connectionInfo);

    // Set up AI service proxy connection
    this.setupAIServiceProxy(ws, connectionInfo);

    // Handle client disconnection
    ws.on("close", () => {
      this.handleDisconnection(ws);
    });

    // Handle ping/pong for heartbeat
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    // Handle client errors
    ws.on("error", (error) => {
      logger.error("WebSocket client error", {
        userId: ws.userId,
        error: error.message,
      });
      this.handleDisconnection(ws);
    });

    // Send connection confirmation
    ws.send(
      JSON.stringify({
        type: "connection",
        status: "connected",
        message: "WebSocket connection established",
        timestamp: new Date().toISOString(),
      })
    );
  }

  private setupMessageHandler(
    ws: AuthenticatedWebSocket,
    connectionInfo: ConnectionInfo
  ): void {
    // Handle client messages immediately
    ws.on("message", async (data) => {
      try {
        const message = JSON.parse(data.toString());
        logger.debug("Processing client message", {
          userId: connectionInfo.userId,
          messageType: message.type || "unknown",
          message: message,
        });

        // Handle conversation-related messages
        if (message.type === "chat" || message.type === "message") {
          await this.handleChatMessage(ws, connectionInfo, message);

          // Get conversation history for context
          if (ws.currentConversationId) {
            const conversationHistory = await this.getConversationHistory(
              ws.currentConversationId,
              parseInt(connectionInfo.userId),
              6 // Optimized: Last 6 messages for context (reduced from 10 for token efficiency)
            );

            // Enhance the message with conversation history
            message.conversation_history = conversationHistory;
            message.conversation_id = ws.currentConversationId;

            logger.debug("Enhanced message with conversation context", {
              userId: connectionInfo.userId,
              conversationId: ws.currentConversationId,
              historyLength: conversationHistory.length,
            });
          }
        }

        // Forward to AI service if connection is available
        if (ws.aiServiceWs && ws.aiServiceWs.readyState === WebSocket.OPEN) {
          // Transform message format for AI service
          const aiMessage = {
            message: message.message || message.content || "",
            conversation_id:
              message.conversation_id || ws.currentConversationId,
            conversation_history: message.conversation_history || [],
            context: message.context || {},
          };

          logger.debug("Forwarding message to AI service", {
            userId: connectionInfo.userId,
            messageType: message.type,
            aiMessage: aiMessage,
          });
          ws.aiServiceWs.send(JSON.stringify(aiMessage));
        } else {
          logger.warn("AI service connection not available", {
            userId: connectionInfo.userId,
            aiServiceWsState: ws.aiServiceWs?.readyState || "not_created",
          });

          // Send error response to client
          ws.send(
            JSON.stringify({
              type: "error",
              message: "AI service is currently unavailable. Please try again.",
              timestamp: new Date().toISOString(),
            })
          );
        }
      } catch (error) {
        logger.error("Error processing client message", {
          userId: connectionInfo.userId,
          error: error instanceof Error ? error.message : "Unknown error",
        });

        ws.send(
          JSON.stringify({
            type: "error",
            message: "Invalid message format",
            timestamp: new Date().toISOString(),
          })
        );
      }
    });
  }

  private setupAIServiceProxy(
    ws: AuthenticatedWebSocket,
    connectionInfo: ConnectionInfo
  ): void {
    try {
      // Convert HTTP URL to WebSocket URL
      const wsUrl = this.aiServiceUrl
        .replace("http://", "ws://")
        .replace("https://", "wss://");
      const aiWsUrl = `${wsUrl}/ai/chat/ws/${connectionInfo.userId}?token=${connectionInfo.token}`;

      // logger.info("Establishing AI service WebSocket connection", {
      //   userId: connectionInfo.userId,
      //   aiWsUrl: aiWsUrl.replace(connectionInfo.token, "[TOKEN]"), // Hide token in logs
      // });

      // Create WebSocket connection to AI service
      const aiWs = new WebSocket(aiWsUrl);
      ws.aiServiceWs = aiWs;

      // Handle AI service connection
      aiWs.on("open", () => {
        logger.info("AI service WebSocket connected", {
          userId: connectionInfo.userId,
        });

        // Notify client that AI proxy is ready
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "ai_proxy_ready",
              message: "AI service proxy connection established",
              timestamp: new Date().toISOString(),
            })
          );
        }
      });

      // Forward messages from AI service to client
      aiWs.on("message", async (data) => {
        try {
          const message = JSON.parse(data.toString());
          logger.debug("Processing AI service response", {
            userId: connectionInfo.userId,
            messageType: message.type || "unknown",
          });

          // Handle AI responses and persist them
          if (message.type === "chat_response" || message.type === "response") {
            await this.handleAIResponse(ws, connectionInfo, message);
          }

          if (ws.readyState === WebSocket.OPEN) {
            ws.send(data.toString());
          }
        } catch (error) {
          logger.error("Error processing AI service message", {
            userId: connectionInfo.userId,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      });

      // Handle AI service connection errors
      aiWs.on("error", (error) => {
        logger.error("AI service WebSocket error", {
          userId: connectionInfo.userId,
          error: error.message,
        });

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "error",
              message: "AI service connection error",
              timestamp: new Date().toISOString(),
            })
          );
        }
      });

      // Handle AI service disconnection
      aiWs.on("close", (code, reason) => {
        logger.warn("AI service WebSocket disconnected", {
          userId: connectionInfo.userId,
          code,
          reason: reason.toString(),
        });

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "error",
              message: "AI service disconnected",
              code,
              timestamp: new Date().toISOString(),
            })
          );
        }
      });
    } catch (error) {
      logger.error("Failed to establish AI service proxy connection", {
        userId: connectionInfo.userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });

      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "Failed to connect to AI service",
            timestamp: new Date().toISOString(),
          })
        );
      }
    }
  }

  private handleDisconnection(ws: AuthenticatedWebSocket): void {
    if (ws.userId) {
      this.connections.delete(ws.userId);

      // logger.info("WebSocket client disconnected", {
      //   userId: ws.userId,
      //   totalConnections: this.connections.size,
      // });

      // Close AI service connection if exists
      if (ws.aiServiceWs) {
        ws.aiServiceWs.close();
      }
    }
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
        if (!ws.isAlive) {
          // logger.info("Terminating inactive WebSocket connection", {
          //   userId: ws.userId,
          // });
          return ws.terminate();
        }

        ws.isAlive = false;
        ws.ping();
      });
    }, 10000); // Check every 10 seconds

    logger.info("WebSocket heartbeat started");
  }

  private async handleChatMessage(
    ws: AuthenticatedWebSocket,
    connectionInfo: ConnectionInfo,
    message: any
  ): Promise<void> {
    try {
      const userId = parseInt(connectionInfo.userId);

      // Ensure we have a conversation
      if (!ws.currentConversationId) {
        // Create a new conversation if one doesn't exist
        const conversation =
          await mongoConversationRepository.createConversation(userId, {
            title: this.generateConversationTitle(
              message.content || message.message || "New Chat"
            ),
          });
        ws.currentConversationId = (conversation._id as any).toString();

        // logger.info("Created new conversation", {
        //   userId: connectionInfo.userId,
        //   conversationId: conversation._id,
        // });
      }

      // Save user message - ensure conversation ID is available
      if (!ws.currentConversationId) {
        throw new Error("Failed to establish conversation ID");
      }

      await mongoConversationRepository.addMessageToConversation(
        ws.currentConversationId,
        userId,
        {
          role: "user",
          content: message.content || message.message || "",
          message_type: message.type || "chat",
          metadata: {
            timestamp: new Date().toISOString(),
            client_message_id: message.id,
            ...message.metadata,
          },
        }
      );

      logger.debug("User message persisted", {
        userId: connectionInfo.userId,
        conversationId: ws.currentConversationId,
      });
    } catch (error) {
      logger.error("Error handling chat message", {
        userId: connectionInfo.userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  private async getConversationHistory(
    conversationId: string,
    userId: number,
    maxMessages: number = 20
  ): Promise<any[]> {
    try {
      const conversation =
        await mongoConversationRepository.getConversationById(
          conversationId,
          userId
        );

      if (!conversation || !conversation.messages) {
        return [];
      }

      // Get the last N messages for context (excluding the current message)
      const messages = conversation.messages
        .slice(-maxMessages - 1, -1) // Get last N messages excluding the most recent
        .map((msg) => ({
          role: msg.role,
          content: msg.content,
          timestamp: msg.created_at,
        }));

      logger.debug("Retrieved conversation history", {
        conversationId,
        userId,
        messageCount: messages.length,
      });

      return messages;
    } catch (error) {
      logger.error("Error retrieving conversation history", {
        conversationId,
        userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return [];
    }
  }

  private async handleAIResponse(
    ws: AuthenticatedWebSocket,
    connectionInfo: ConnectionInfo,
    message: any
  ): Promise<void> {
    try {
      const userId = parseInt(connectionInfo.userId);

      if (ws.currentConversationId) {
        // Save AI response
        await mongoConversationRepository.addMessageToConversation(
          ws.currentConversationId,
          userId,
          {
            role: "assistant",
            content: message.content || message.message || "",
            message_type: message.type || "chat_response",
            metadata: {
              timestamp: new Date().toISOString(),
              conversation_id: message.conversation_id,
              suggested_actions: message.suggested_actions,
              ...message.metadata,
            },
          }
        );

        logger.debug("AI response persisted", {
          userId: connectionInfo.userId,
          conversationId: ws.currentConversationId,
        });
      } else {
        logger.warn("No conversation ID available for AI response", {
          userId: connectionInfo.userId,
        });
      }
    } catch (error) {
      logger.error("Error handling AI response", {
        userId: connectionInfo.userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  private generateConversationTitle(firstMessage: string): string {
    // Extract a meaningful title from the first message
    const words = firstMessage.trim().split(" ").slice(0, 6);
    let title = words.join(" ");

    if (title.length > 50) {
      title = title.substring(0, 47) + "...";
    }

    return title || "New Conversation";
  }

  public async setConversationForUser(
    userId: string,
    conversationId: string
  ): Promise<boolean> {
    const ws = this.connections.get(userId);
    if (ws) {
      ws.currentConversationId = conversationId;
      return true;
    }
    return false;
  }

  public getConnectionCount(): number {
    return this.connections.size;
  }

  public getConnectedUsers(): string[] {
    return Array.from(this.connections.keys());
  }

  public isUserConnected(userId: string): boolean {
    return this.connections.has(userId);
  }

  public sendToUser(userId: string, message: any): boolean {
    const ws = this.connections.get(userId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
      return true;
    }
    return false;
  }

  public broadcast(message: any, excludeUserId?: string): void {
    const messageStr = JSON.stringify(message);
    this.connections.forEach((ws, userId) => {
      if (userId !== excludeUserId && ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    });
  }

  public shutdown(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
      if (ws.aiServiceWs) {
        ws.aiServiceWs.close();
      }
      ws.close();
    });

    this.wss.close();
    // logger.info("WebSocket service shutdown complete");
  }
}
