import express, { NextFunction, Request, Response } from "express";
import axios, { AxiosError } from "axios";
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";
import { AIAuthMiddleware, validateAIUserContext } from "../middleware/aiAuth";
import {
  mergeConversation,
  appendAssistantReply,
  getConversation,
  trimConversation,
} from "../utils/redisClient";

const router = express.Router();

// AI Service configuration
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://localhost:8888";
const AI_SERVICE_TIMEOUT = parseInt(process.env.AI_SERVICE_TIMEOUT || "30000");

// Create axios instance for AI service with default configuration
const aiServiceClient = axios.create({
  baseURL: AI_SERVICE_URL,
  timeout: AI_SERVICE_TIMEOUT,
  headers: {
    "Content-Type": "application/json",
  },
});

// Helper function to handle AI service requests
const proxyToAI = async (
  endpoint: string,
  method: "GET" | "POST" = "POST",
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // logger.info(`Proxying ${method} request to AI service: ${endpoint}`, {
    //   user_id: req.user?.id,
    //   endpoint,
    // });

    // Ensure user context is added to request body for POST requests
    let requestData = req.body;
    if (method === "POST" && req.user) {
      requestData = {
        ...req.body,
        user_id: req.body.user_id || req.user.id, // Use existing user_id or fallback to authenticated user
      };
    }

    // Create a backend-signed token for the AI service to consume.
    // Prefer backend JWT_SECRET, fallback to AI service key if present.
    const signingSecret = process.env.JWT_SECRET || process.env.JWT_SECRET_KEY;
    let forwardedAuthorization = req.headers.authorization;
    try {
      if (signingSecret && req.user) {
        const aiPayload = {
          id: req.user.id,
          email: req.user.email,
          name: req.user.name,
          roles: req.user.roles || ["user"],
        };
        // short lived token
        const aiToken = jwt.sign(aiPayload, signingSecret, { expiresIn: "5m" });
        forwardedAuthorization = `Bearer ${aiToken}`;
        logger.debug("Minted backend JWT for AI proxy", {
          user_id: req.user?.id,
        });
      }
    } catch (mintErr) {
      logger.warn(
        "Failed to mint backend JWT for AI proxy, forwarding original Authorization header",
        {
          error: String(mintErr),
        }
      );
    }

    // Debug: log the request data we will forward (truncate large payloads)
    // Ensure verse_reference is present for the AI agent: prefer explicit verse_reference,
    // otherwise fall back to verse_text or verse_id when available (helps frontend shape differences).
    try {
      const rd: any = requestData as any;
      const hadVerseRef = Boolean(
        rd && (rd.verse_reference || rd.verse_id || rd.verse_text)
      );
      if (!rd.verse_reference) {
        rd.verse_reference = rd.verse_text || rd.verse_id || rd.verse_reference;
        if (rd.verse_reference) {
          // logger.info("AI proxy - populated verse_reference from fallback", {
          //   user_id: req.user?.id,
          //   endpoint,
          //   verse_reference_preview: String(rd.verse_reference).slice(0, 120),
          // });
        }
      }
    } catch (e) {
      logger.debug("AI proxy - failed to populate verse_reference fallback", {
        error: String(e),
      });
    }
    try {
      // logger.info("AI proxy - forwarding requestData", {
      //   user_id: req.user?.id,
      //   endpoint,
      //   requestData: JSON.stringify(requestData).slice(0, 2000),
      // });
    } catch (e) {
      // logger.info("AI proxy - failed to stringify requestData", {
      //   error: String(e),
      // });
    }

    if (forwardedAuthorization) {
      // logger.info("AI proxy - forwarded Authorization prefix", {
      //   user_id: req.user?.id,
      //   endpoint,
      //   authPrefix: forwardedAuthorization.slice(0, 12),
      // });
    }

    // Build params to forward to AI service. Some AI endpoints expect a
    // `token` query parameter (WebSocket or specific token handling), so when
    // we forward Authorization we also add the raw token into the query params
    // to preserve compatibility.
    const params: any = {
      ...req.query,
    };
    if (forwardedAuthorization) {
      try {
        const tokenOnly = String(forwardedAuthorization).replace(
          /^Bearer\s+/i,
          ""
        );
        params.token = tokenOnly;
      } catch (e) {
        // if something goes wrong, skip adding token param but continue
        logger.debug("AI proxy - failed to extract token for query param", {
          error: String(e),
        });
      }
    }

    const config = {
      method,
      url: endpoint,
      ...(method === "POST" && { data: requestData }),
      headers: {
        ...(forwardedAuthorization && {
          Authorization: forwardedAuthorization,
        }),
        "Content-Type": "application/json",
      },
      // Forward assembled query parameters (includes token when available)
      params,
    };

    // Attempt request with one retry for transient network errors
    let response;

    // logger.info(`Attempting request to: ${AI_SERVICE_URL}${endpoint}`, {
    //   user_id: req.user?.id,
    //   endpoint,
    //   method,
    // });

    try {
      response = await aiServiceClient.request(config);
    } catch (err) {
      // If transient (ECONNREFUSED / ETIMEDOUT) try once after short delay
      const code = (err as any)?.code;
      const transient = code === "ECONNREFUSED" || code === "ETIMEDOUT";
      if (transient) {
        logger.warn(
          "Transient network error to AI service, retrying once after 250ms",
          {
            endpoint,
            code,
          }
        );
        await new Promise((r) => setTimeout(r, 250));
        response = await aiServiceClient.request(config);
      } else {
        throw err;
      }
    }

    // logger.info(`AI service response: ${response.status}`, {
    //   user_id: req.user?.id,
    //   endpoint,
    //   status: response.status,
    // });
    return res.status(response.status).json(response.data);
  } catch (error) {
    if (error instanceof AxiosError) {
      logger.error(`AI service error: ${error.message}`, {
        endpoint,
        status: error.response?.status,
        data: error.response?.data,
      });

      // Return the AI service error response if available
      if (error.response) {
        return res.status(error.response.status).json({
          error: error.response.data?.error || "AI service error",
          details: error.response.data,
        });
      }

      // Network or timeout error
      return res.status(503).json({
        error: "AI service unavailable",
        message: "Unable to connect to AI service",
      });
    }

    logger.error(`Unexpected error in AI proxy: ${error}`);
    next(error);
  }
};

// GET /api/ai/health - Health check endpoint (no auth required)
router.get(
  "/health",
  async (req: Request, res: Response, next: NextFunction) => {
    await proxyToAI("/health", "GET", req as AuthenticatedRequest, res, next);
  }
);

// All other AI routes require authentication and AI-specific validation
router.use(RequestAuthourizer);
router.use(AIAuthMiddleware);
router.use(validateAIUserContext);

// GET /api/ai/conversations/:id - fetch a stored conversation
router.get(
  "/conversations/:id",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const convIdParam = req.params.id;
      const key = `conversation:${convIdParam}`;
      const conv = await getConversation(key);
      // If not found, return empty conversation so frontend can hydrate safely
      const safeConv = Array.isArray(conv) ? conv : [];
      return res
        .status(200)
        .json({ conversation_id: convIdParam, conversation: safeConv });
    } catch (err) {
      logger.error("Failed to fetch conversation", {
        error: String(err),
      });
      return res.status(500).json({ error: "Failed to fetch conversation" });
    }
  }
);

// POST /api/ai/scripture/search - Scripture search endpoint
router.post(
  "/scripture/search",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/scripture/search", "POST", req, res, next);
  }
);

// POST /api/ai/chat - Chatbot conversation endpoint
router.post(
  "/chat",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      // Conversation caching / merging in Redis (delegated to utils)
      const body: any = req.body || {};
      const incomingHistory: any[] = body.conversation_history || [];

      // Ensure we have a conversation_id
      const convId =
        body.conversation_id || `conv:${req.user?.id}:${Date.now()}`;
      const key = `conversation:${convId}`;

      // Merge histories (append) and persist via helper
      const merged = await mergeConversation(key, incomingHistory);

      // Build the requestData to send to AI service (include trimmed merged history and conversation_id)
      const trimmed = trimConversation(merged);

      // Sanitize conversation history to avoid forwarding previous tool-call
      // metadata (tool_calls, tool_call_id, name) which can contain
      // stringified parameters and confuse function-calling validation
      // in downstream LLMs. Replace each message with a copy that has
      // tool-related fields removed.
      const sanitizedHistory = (trimmed || []).map((m: any) => {
        if (!m || typeof m !== "object") return m;
        const copy: any = { ...m };
        if (copy.tool_calls) delete copy.tool_calls;
        if (copy.tool_call_id) delete copy.tool_call_id;
        if (copy.name) delete copy.name;
        return copy;
      });

      const requestData = {
        ...body,
        conversation_id: convId,
        conversation_history: sanitizedHistory,
        user_id: body.user_id || req.user?.id,
      };

      // Create forwarded Authorization (same logic as proxyToAI)
      const signingSecret =
        process.env.JWT_SECRET || process.env.JWT_SECRET_KEY;
      let forwardedAuthorization = req.headers.authorization;
      try {
        if (signingSecret && req.user) {
          const aiPayload = {
            id: req.user.id,
            email: req.user.email,
            name: req.user.name,
            roles: req.user.roles || ["user"],
          };
          const aiToken = jwt.sign(aiPayload, signingSecret, {
            expiresIn: "5m",
          });

          // (route registration moved out of request handler)
          forwardedAuthorization = `Bearer ${aiToken}`;
        }
      } catch (mintErr) {
        logger.warn("Failed to mint backend JWT for AI proxy (chat)", {
          error: String(mintErr),
        });
      }

      // Build params (preserve token in query param when present)
      const params: any = { ...req.query };
      if (forwardedAuthorization) {
        try {
          const tokenOnly = String(forwardedAuthorization).replace(
            /^Bearer\s+/i,
            ""
          );
          params.token = tokenOnly;
        } catch (e) {
          logger.debug(
            "AI proxy (chat) - failed to extract token for query param",
            { error: String(e) }
          );
        }
      }

      // Further sanitize top-level request body fields that might carry
      // tool-related artifacts. We only strip tool_* fields from objects.
      function sanitizeObj(obj: any) {
        if (!obj || typeof obj !== "object") return obj;
        const copy: any = Array.isArray(obj) ? [...obj] : { ...obj };
        for (const k of Object.keys(copy)) {
          if (k === "tool_calls" || k === "tool_call_id" || k === "name") {
            delete copy[k];
            continue;
          }
          if (typeof copy[k] === "object") copy[k] = sanitizeObj(copy[k]);
        }
        return copy;
      }

      const sanitizedRequestData = sanitizeObj(requestData);

      const config = {
        method: "POST" as const,
        url: "/ai/chat",
        data: sanitizedRequestData,
        headers: {
          ...(forwardedAuthorization && {
            Authorization: forwardedAuthorization,
          }),
          "Content-Type": "application/json",
        },
        params,
      };

      // Make the AI service request (capture response so we can append assistant reply to Redis)
      let aiResponse;
      try {
        aiResponse = await aiServiceClient.request(config);
      } catch (err) {
        // If transient, retry once (same behavior as proxyToAI)
        const code = (err as any)?.code;
        const transient = code === "ECONNREFUSED" || code === "ETIMEDOUT";
        if (transient) {
          await new Promise((r) => setTimeout(r, 250));
          aiResponse = await aiServiceClient.request(config);
        } else {
          throw err;
        }
      }

      // If AI returned a message, append it to Redis history via helper
      try {
        const respData = aiResponse?.data || {};
        // Try to extract final assistant text (common paths)
        let assistantText: string | undefined;
        if (respData.message) assistantText = respData.message;
        else if (respData.response)
          assistantText =
            typeof respData.response === "string"
              ? respData.response
              : JSON.stringify(respData.response);
        else if (
          respData.chatbot_response &&
          respData.chatbot_response.response
        )
          assistantText = respData.chatbot_response.response;

        if (assistantText) {
          const assistantEntry = {
            role: "assistant",
            content: assistantText,
            ts: Date.now(),
          };
          await appendAssistantReply(key, assistantEntry);
        }
      } catch (err) {
        logger.warn("Failed to append assistant reply to Redis via helper", {
          error: String(err),
        });
      }

      // Ensure the response includes conversation_id so frontend can persist it
      try {
        const respBody = aiResponse?.data;
        // If respBody is not an object (string or other), wrap it and include conversation_id
        if (!respBody || typeof respBody !== "object") {
          const wrapped: any = { conversation_id: convId };
          if (respBody) wrapped.response = respBody;
          return res.status(aiResponse.status).json(wrapped);
        }

        // If AI service already returned a conversation_id, preserve it; otherwise attach ours
        const responseWithConv = Object.prototype.hasOwnProperty.call(
          respBody,
          "conversation_id"
        )
          ? respBody
          : { ...respBody, conversation_id: convId };

        return res.status(aiResponse.status).json(responseWithConv);
      } catch (err) {
        logger.warn("Failed to attach conversation_id to AI response", {
          error: String(err),
        });
        return res.status(aiResponse.status).json(aiResponse.data);
      }
    } catch (err) {
      // Fallback to original proxy if anything unexpected happens
      logger.error("Error in chat proxy with Redis: ", { error: String(err) });
      return proxyToAI("/ai/chat", "POST", req, res, next);
    }
  }
);

// POST /api/ai/devotionals/generate - Devotional generation endpoint
router.post(
  "/devotionals/generate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/devotionals/generate", "POST", req, res, next);
  }
);

// POST /api/ai/prayers/generate - Prayer generation endpoint
router.post(
  "/prayers/generate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/prayers/generate", "POST", req, res, next);
  }
);

// POST /api/ai/commentary/generate - Commentary generation endpoint
router.post(
  "/commentary/generate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/commentary/generate", "POST", req, res, next);
  }
);

// POST /api/ai/study-guides/generate - Study guide generation endpoint
router.post(
  "/study-guides/generate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/study-guides/generate", "POST", req, res, next);
  }
);

// POST /api/ai/orchestrate - Multi-agent orchestration endpoint
router.post(
  "/orchestrate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/orchestrate", "POST", req, res, next);
  }
);

// POST /api/ai/personalized-devotions/generate - Personalized devotional generation endpoint
router.post(
  "/personalized-devotions/generate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI(
      "/ai/personalized-devotions/generate",
      "POST",
      req,
      res,
      next
    );
  }
);

// GET /api/ai/personalized-devotions/today - Get today's personalized devotional
router.get(
  "/personalized-devotions/today",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/personalized-devotions/today", "GET", req, res, next);
  }
);

// POST /api/ai/personalized-devotions/regenerate - Regenerate today's personalized devotional
router.post(
  "/personalized-devotions/regenerate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI(
      "/ai/personalized-devotions/regenerate",
      "POST",
      req,
      res,
      next
    );
  }
);

// POST /api/ai/sermons/generate - Sermon generation endpoint
router.post(
  "/sermons/generate",
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    await proxyToAI("/ai/sermons/generate", "POST", req, res, next);
  }
);

export default router;
