import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "@/config/firebase";

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

interface ScriptureSearchRequest {
  query: string;
  limit?: number;
  context?: string;
}

interface ChatRequest {
  message: string;
  conversationId?: string;
  context?: object;
  conversation_history?: Array<{
    role: string;
    content: string;
    tool_calls?: any;
    tool_call_id?: string;
    name?: string;
  }>;
}

interface DevotionalRequest {
  topic?: string;
  verses?: string[];
  userPreferences?: object;
}

interface PrayerRequest {
  prompt: string;
  tone?: string; // reverent, conversational, liturgical
  length?: string; // short, medium, long
  use_name?: boolean;
  user_id?: string;
}

interface CommentaryRequest {
  verse_reference: string;
  verse_text?: string; // Optional verse text content
  commentary_type: string;
  user_preferences?: object;
  user_id?: string; // Optional since aiService will add it
}

interface StudyGuideRequest {
  topic: string;
  verses?: string[];
  difficulty?: string;
}

interface OrchestrationRequest {
  query: string;
  preferredAgents?: string[];
  context?: object;
}

class AIService {
  private async getAuthHeaders(): Promise<{ [key: string]: string }> {
    const user = await AsyncStorage.getItem("user");
    const userData = user ? JSON.parse(user) : null;

    let idToken = userData?.idToken;

    if (!idToken) {
      try {
        const currentUser = auth.currentUser;
        if (currentUser) {
          idToken = await currentUser.getIdToken();
        }
      } catch (error) {
        console.warn("Failed to get fresh Firebase token:", error);
      }
    }

    if (!idToken) {
      throw new Error("No authentication token found");
    }

    // safe debug (show only prefix; remove after debugging)
    console.log("[debug] auth header prefix:", idToken.slice(0, 12));

    return {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    };
  }

  /**
   * Helper to perform fetch with automatic token-refresh + retry
   * when backend indicates the Firebase token was expired.
   */
  private async fetchWithAuthRetry(
    input: RequestInfo,
    init: RequestInit
  ): Promise<Response> {
    const headers = await this.getAuthHeaders();
    init.headers = { ...(init.headers || {}), ...headers } as any;

    let res = await fetch(input, init);

    // If backend indicates token expired, try refreshing the Firebase ID token once
    if (res.status === 401) {
      try {
        const bodyText = await res.text();
        let bodyJson: any = null;
        try {
          bodyJson = JSON.parse(bodyText);
        } catch (e) {
          // ignore
        }

        if (bodyJson?.error === "INVALID_OR_EXPIRED_FIREBASE_TOKEN") {
          const currentUser = auth.currentUser;
          if (currentUser) {
            // force refresh the ID token
            const newToken = await currentUser.getIdToken(true);
            // persist the new token in AsyncStorage user object if present
            try {
              const stored = await AsyncStorage.getItem("user");
              const storedUser = stored ? JSON.parse(stored) : {};
              storedUser.idToken = newToken;
              await AsyncStorage.setItem("user", JSON.stringify(storedUser));
            } catch (e) {
              // ignore storage errors
            }

            // retry the original request with refreshed token
            const refreshedHeaders = await this.getAuthHeaders();
            init.headers = {
              ...(init.headers || {}),
              ...refreshedHeaders,
            } as any;
            res = await fetch(input, init);
          }
        }
      } catch (e) {
        // If anything goes wrong, just fall through and return the original response
        console.warn(
          "fetchWithAuthRetry: error while attempting token refresh",
          e
        );
      }
    }

    // Convert AI rate-limit responses into structured errors for callers
    await this.handlePotentialRateLimit(res);

    return res;
  }

  // If a downstream AI service returned a 429, parse and throw a structured error
  // so callers can surface a friendly message to users.
  private async handlePotentialRateLimit(res: Response) {
    if (res.status !== 429) return;

    let bodyText = "";
    try {
      bodyText = await res.text();
    } catch (e) {
      // ignore
    }

    let bodyJson: any = null;
    try {
      bodyJson = JSON.parse(bodyText);
    } catch (e) {
      // ignore
    }

    const message =
      bodyJson?.detail?.message || bodyJson?.message || "Rate limit exceeded";
    const rateLimitInfo =
      bodyJson?.detail?.rate_limit_info || bodyJson?.rate_limit_info || null;

    const err: any = new Error(message);
    err.isRateLimit = true;
    err.rateLimitInfo = rateLimitInfo;
    throw err;
  }

  /**
   * Search for Bible verses using AI
   */
  async searchScripture(request: ScriptureSearchRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/scripture/search`,
      {
        method: "POST",
        body: JSON.stringify(request),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to search scripture");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Send a chat message to the AI
   */
  async sendChatMessage(request: ChatRequest): Promise<any> {
    const headers = await this.getAuthHeaders();
    // Ensure user_id is present for AI service validation
    const stored = await AsyncStorage.getItem("user");
    const storedUser = stored ? JSON.parse(stored) : null;
    const inferredUserId =
      storedUser?.id || storedUser?.firebaseUid || storedUser?.user_id;

    const rawUserId = (request as any).user_id || inferredUserId;
    const userIdString =
      rawUserId !== undefined && rawUserId !== null
        ? String(rawUserId)
        : undefined;
    if (!userIdString) {
      console.warn(
        "aiService.sendChatMessage: no user_id could be inferred - AI service may reject the request"
      );
    }

    const payload = {
      ...request,
      user_id: userIdString,
    };

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/chat`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );

    // Better error diagnostics: include response body when available
    if (!response.ok) {
      let errText = `Failed to send chat message: ${response.status}`;
      try {
        const errBody = await response.text();
        errText += ` - ${errBody}`;
      } catch (e) {
        // ignore
      }
      throw new Error(errText);
    }

    const data = await response.json();

    // Debug: log what the backend actually returns
    console.log("Backend response data:", JSON.stringify(data, null, 2));

    // The AI service returns ChatResponse directly, not wrapped in { response: ... }
    return data;
  }

  /**
   * Generate a personalized devotional
   */
  async generateDevotional(request: DevotionalRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/devotionals/generate`,
      {
        method: "POST",
        body: JSON.stringify(request),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to generate devotional");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Generate a prayer
   */
  async generatePrayer(request: PrayerRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    // Add user_id from auth if not provided
    const stored = await AsyncStorage.getItem("user");
    const storedUser = stored ? JSON.parse(stored) : null;
    const userId = request.user_id || storedUser?.id || storedUser?.firebaseUid;

    const requestWithUserId = {
      ...request,
      user_id: userId ? String(userId) : undefined,
    };

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/prayers/generate`,
      {
        method: "POST",
        body: JSON.stringify(requestWithUserId),
      }
    );

    if (!response.ok) {
      // Try to include backend error details for better user-facing messages
      let errText = `Failed to generate prayer: ${response.status}`;
      try {
        const text = await response.text();
        if (text) {
          // If it's JSON with message, prefer that
          try {
            const j = JSON.parse(text);
            const bodyMsg = j?.message || j?.error || j?.detail || null;
            if (bodyMsg) errText += ` - ${bodyMsg}`;
            else errText += ` - ${text}`;
          } catch (e) {
            errText += ` - ${text}`;
          }
        }
      } catch (e) {
        // ignore
      }
      throw new Error(errText);
    }

    const data = await response.json();
    return data;
  }

  /**
   * Generate commentary for verses
   */
  async generateCommentary(request: CommentaryRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/commentary/generate`,
      {
        method: "POST",
        body: JSON.stringify(request),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to generate commentary");
    }

    const data = await response.json();
    // backend may return { response: {...} } or the object directly
    return data.response ?? data;
  }

  /**
   * Generate a study guide
   */
  async generateStudyGuide(request: StudyGuideRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/study-guides/generate`,
      {
        method: "POST",
        body: JSON.stringify(request),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to generate study guide");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Use AI orchestration for complex queries
   */
  async orchestrate(request: OrchestrationRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/orchestrate`,
      {
        method: "POST",
        body: JSON.stringify(request),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to orchestrate AI request");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Check AI service health
   */
  async checkHealth(): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/health`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      throw new Error("AI service health check failed");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Fetch a stored conversation by id from backend
   */
  async getConversation(conversationId: string): Promise<any> {
    const headers = await this.getAuthHeaders();
    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/conversations/${conversationId}`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch conversation");
    }

    const data = await response.json();
    // returns { conversation_id, conversation }
    return data;
  }

  /**
   * Create WebSocket connection for real-time chat
   */
  createChatWebSocket(
    onMessage: (message: any) => void,
    onError: (error: Event) => void,
    onClose: (event: CloseEvent) => void
  ): WebSocket | null {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const token = user.idToken;

      if (!token) {
        throw new Error("No authentication token found");
      }

      const wsUrl = `ws://${BACKEND_URL.replace(
        /^https?:\/\//,
        ""
      )}/ws/chat?token=${token}`;
      const ws = new WebSocket(wsUrl);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          onMessage(data);
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      };

      ws.onerror = onError;
      ws.onclose = onClose;

      return ws;
    } catch (error) {
      console.error("Failed to create WebSocket connection:", error);
      return null;
    }
  }

  /**
   * Send message via WebSocket
   */
  sendWebSocketMessage(
    ws: WebSocket,
    message: string,
    conversationId?: string
  ): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "chat",
          content: message,
          conversationId,
        })
      );
    } else {
      throw new Error("WebSocket connection is not open");
    }
  }
}

export const aiService = new AIService();
export type {
  ScriptureSearchRequest,
  ChatRequest,
  DevotionalRequest,
  PrayerRequest,
  CommentaryRequest,
  StudyGuideRequest,
  OrchestrationRequest,
};
