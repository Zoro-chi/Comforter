import express, { NextFunction, Request, Response } from "express";
import axios, { AxiosError } from "axios";
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";
import { AIAuthMiddleware, validateAIUserContext } from "../middleware/aiAuth";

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
    logger.info(`Proxying ${method} request to AI service: ${endpoint}`, {
      user_id: req.user?.id,
      endpoint,
    });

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
          logger.info("AI proxy - populated verse_reference from fallback", {
            user_id: req.user?.id,
            endpoint,
            verse_reference_preview: String(rd.verse_reference).slice(0, 120),
          });
        }
      }
    } catch (e) {
      logger.debug("AI proxy - failed to populate verse_reference fallback", {
        error: String(e),
      });
    }
    try {
      logger.info(
        "AI proxy - forwarding requestData: %s",
        JSON.stringify(requestData).slice(0, 2000),
        {
          user_id: req.user?.id,
          endpoint,
        }
      );
    } catch (e) {
      logger.info("AI proxy - failed to stringify requestData", {
        error: String(e),
      });
    }

    if (forwardedAuthorization) {
      logger.info(
        "AI proxy - forwarded Authorization prefix: %s",
        forwardedAuthorization.slice(0, 12),
        {
          user_id: req.user?.id,
          endpoint,
        }
      );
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

    logger.info(`Attempting request to: ${AI_SERVICE_URL}${endpoint}`, {
      user_id: req.user?.id,
      endpoint,
      method,
    });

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

    logger.info(`AI service response: ${response.status}`, {
      user_id: req.user?.id,
      endpoint,
      status: response.status,
    });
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
    await proxyToAI("/ai/chat", "POST", req, res, next);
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

export default router;
