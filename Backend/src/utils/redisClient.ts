import Redis from "ioredis";
import { logger } from "../utils/logger";

// Message shape used for stored conversations
export interface ChatMessage {
  role: "user" | "assistant" | "tool" | "system" | string;
  content: string;
  ts?: number; // epoch ms
  // optional tool-related fields
  tool_calls?: any;
  tool_call_id?: string;
  name?: string;
}

function normalizeMessage(m: any): ChatMessage {
  if (!m || typeof m !== "object") {
    return { role: "user", content: String(m || ""), ts: Date.now() };
  }

  const role = m.role || m.from || "user";
  const content = m.content ?? m.text ?? "";
  let ts = undefined as number | undefined;
  if (m.ts) ts = Number(m.ts);
  else if (m.timestamp) {
    try {
      ts =
        typeof m.timestamp === "number" ? m.timestamp : Date.parse(m.timestamp);
    } catch (e) {
      ts = Date.now();
    }
  } else {
    ts = Date.now();
  }

  const msg: ChatMessage = { role, content, ts };
  if (m.tool_calls) msg.tool_calls = m.tool_calls;
  if (m.tool_call_id) msg.tool_call_id = m.tool_call_id;
  if (m.name) msg.name = m.name;
  return msg;
}

// Initialize Redis client for the backend. Uses Railway REDIS_URL or fallback to individual env vars.
let redis: Redis;

try {
  const redisUrl =
    process.env.REDIS_URL ||
    process.env.REDIS_PRIVATE_URL ||
    process.env.REDIS_PUBLIC_URL;

  if (redisUrl) {
    // Use Railway's Redis connection string (preferred)
    console.log(
      `[redis] attempting connection with URL: ${redisUrl.replace(
        /:[^:@]*@/,
        ":***@"
      )}`
    );
    redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true, // Don't connect immediately
      connectTimeout: 10000,
      commandTimeout: 5000,
    } as any);
    console.log("[redis] initialized with Railway Redis URL");
  } else if (process.env.REDIS_HOST || process.env.NODE_ENV !== "production") {
    // Fallback to individual host/port (for local development)
    const host = process.env.REDIS_HOST || "redis";
    const port = parseInt(process.env.REDIS_PORT || "6379");
    const password = process.env.REDIS_PASSWORD || undefined;

    console.log(`[redis] attempting connection with host: ${host}:${port}`);
    redis = new Redis({
      host,
      port,
      password,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      connectTimeout: 10000,
      commandTimeout: 5000,
    } as any);
    console.log(`[redis] initialized with host ${host}:${port}`);
  } else {
    // In production without Redis URL, create a mock client that always fails gracefully
    console.log(
      "[redis] no Redis configuration found, creating mock client for graceful degradation"
    );
    redis = new Redis({ lazyConnect: true, maxRetriesPerRequest: 0 } as any);
  }

  redis.on("error", (err: any) => {
    logger.warn("Redis client error", { error: String(err) });
    // Don't throw error here, just log it for graceful degradation
  });

  redis.on("connect", () => {
    console.log("[redis] connected successfully");
  });

  redis.on("ready", () => {
    console.log("[redis] ready for commands");
  });

  redis.on("close", () => {
    console.log("[redis] connection closed");
  });

  // Test connection on startup, but don't fail if Redis is unavailable
  redis.ping().catch((err) => {
    logger.warn("Redis ping failed - Redis features will be degraded", {
      error: String(err),
    });
  });
} catch (err) {
  console.error("[redis] initialization failed:", err);
  // Create a mock redis client that logs warnings
  redis = {
    get: async () => {
      logger.warn("Redis unavailable, returning null");
      return null;
    },
    set: async () => {
      logger.warn("Redis unavailable, skipping set");
      return "OK";
    },
    expire: async () => {
      logger.warn("Redis unavailable, skipping expire");
      return 1;
    },
  } as any;
}

/**
 * Get a parsed conversation array from Redis. Returns [] on error or missing key.
 */
async function getConversation(
  key: string,
  ttl = parseInt(process.env.CONVERSATION_TTL || "3600")
): Promise<ChatMessage[]> {
  try {
    // Try Redis first
    const raw = await redis.get(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      const msgs = Array.isArray(parsed)
        ? parsed.map((m: any) => normalizeMessage(m))
        : [];
      // Reset TTL (sliding expiry)
      try {
        await redis.expire(key, ttl);
      } catch (e) {
        logger.debug("Failed to refresh TTL on getConversation", {
          error: String(e),
        });
      }
      return msgs;
    }
  } catch (err) {
    logger.debug("Redis get failed, trying database fallback", {
      error: String(err),
    });
  }

  // Fallback to database when Redis is unavailable
  try {
    const { sequelize } = require("../db/pg/connection");
    const result = await sequelize.query(
      `SELECT messages, expires_at FROM conversations 
       WHERE conversation_key = :key AND (expires_at IS NULL OR expires_at > now())`,
      {
        replacements: { key },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    if (result.length > 0) {
      const msgs = Array.isArray(result[0].messages)
        ? result[0].messages.map((m: any) => normalizeMessage(m))
        : [];

      // Update TTL in database
      await sequelize.query(
        `UPDATE conversations SET expires_at = now() + interval ':ttl seconds' WHERE conversation_key = :key`,
        { replacements: { key, ttl } }
      );

      return msgs;
    }
  } catch (dbErr) {
    logger.debug("Database fallback failed", { error: String(dbErr) });
  }

  return [];
}

/**
 * Persist a conversation array into Redis with TTL (seconds).
 */
async function setConversation(
  key: string,
  messages: ChatMessage[],
  ttl = parseInt(process.env.CONVERSATION_TTL || "3600")
): Promise<void> {
  if (!messages || messages.length === 0) {
    logger.debug("No messages to save");
    return;
  }

  let redisSuccess = false;

  // Try Redis first
  try {
    const data = JSON.stringify(messages);
    await redis.setex(key, ttl, data);
    logger.debug(`Saved ${messages.length} messages to Redis with ${ttl}s TTL`);
    redisSuccess = true;
  } catch (redisErr) {
    logger.debug("Redis save failed, using database fallback", {
      error: String(redisErr),
      key,
      messageCount: messages.length,
    });
  }

  // Always save to database as backup/fallback
  try {
    const { sequelize } = require("../db/pg/connection");
    const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();

    await sequelize.query(
      `INSERT INTO conversations (conversation_key, messages, expires_at, created_at, updated_at)
       VALUES (:key, :messages, :expiresAt, now(), now())
       ON CONFLICT (conversation_key) 
       DO UPDATE SET 
         messages = :messages,
         expires_at = :expiresAt,
         updated_at = now()`,
      {
        replacements: {
          key,
          messages: JSON.stringify(messages),
          expiresAt,
        },
      }
    );

    if (!redisSuccess) {
      logger.debug(
        `Saved ${messages.length} messages to database fallback with ${ttl}s TTL`
      );
    }
  } catch (dbErr) {
    logger.error("Failed to save conversation to both Redis and database", {
      redisError: !redisSuccess,
      dbError: String(dbErr),
      key,
      messageCount: messages.length,
    });
  }
}

/**
 * Merge existing conversation with incoming messages (append) and persist.
 * Returns the merged conversation.
 */
async function mergeConversation(
  key: string,
  incoming: any[] = [],
  ttl = parseInt(process.env.CONVERSATION_TTL || "3600")
) {
  const existing = await getConversation(key, ttl);
  // Normalize incoming messages
  const normalizedIncoming = Array.isArray(incoming)
    ? incoming.map((m) => normalizeMessage(m))
    : [];
  const merged = [...existing, ...normalizedIncoming];
  await setConversation(key, merged, ttl);
  try {
    console.log(`[redis] merged conversation_id=${key}`);
  } catch (e) {}
  return merged;
}

/**
 * Append a single assistant reply entry to the conversation and persist.
 */
async function appendAssistantReply(
  key: string,
  assistantEntry: any,
  ttl = parseInt(process.env.CONVERSATION_TTL || "3600")
) {
  try {
    const current = await getConversation(key, ttl);
    const normalized = normalizeMessage(assistantEntry);
    current.push(normalized);
    await setConversation(key, current, ttl);
    try {
      console.log(
        `[redis] appended assistant reply to ${key} -> ${JSON.stringify(
          assistantEntry
        ).slice(0, 1000)}`
      );
    } catch (e) {}
  } catch (err) {
    logger.warn("Failed to append assistant reply to Redis", {
      error: String(err),
    });
  }
}

/**
 * Add a message to a conversation (fetch, append, persist)
 */
async function addMessage(
  key: string,
  message: any,
  ttl = parseInt(process.env.CONVERSATION_TTL || "3600")
) {
  try {
    const current = await getConversation(key, ttl);
    const normalized = normalizeMessage(message);
    current.push(normalized);
    await setConversation(key, current, ttl);
    return true;
  } catch (err) {
    logger.warn("Failed to add message to conversation", {
      error: String(err),
    });
    return false;
  }
}

/**
 * Trim a conversation array to the last N messages. Configurable via env MAX_CONVERSATION_MESSAGES.
 */
function trimConversation(arr: any[], maxMessages?: number) {
  const max =
    typeof maxMessages === "number"
      ? maxMessages
      : parseInt(process.env.MAX_CONVERSATION_MESSAGES || "10");
  if (!Array.isArray(arr)) return arr;
  if (arr.length <= max) return arr;
  try {
    const trimmed = arr.slice(-max);
    console.log(
      `[redis] trimConversation: reduced ${arr.length} -> ${trimmed.length}`
    );
    return trimmed;
  } catch (e) {
    return arr.slice(-max);
  }
}

export {
  redis,
  getConversation,
  setConversation,
  mergeConversation,
  appendAssistantReply,
  trimConversation,
  addMessage,
};
