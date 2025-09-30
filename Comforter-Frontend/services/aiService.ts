import { auth } from "@/config/firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { userDataSyncService } from "./userDataSyncService";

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
  length?: "short" | "medium" | "long" | "extended";
}

interface PrayerRequest {
  prompt: string;
  tone?: string; // reverent, conversational, liturgical
  length?: string; // short, medium, long
  use_name?: boolean;
  user_id?: string;
  user_preferences?: EnhancedUserPreferences; // Enhanced preferences
}

interface CommentaryRequest {
  verse_reference: string;
  verse_text?: string; // Changed back to verse_text to match backend expectation
  commentary_type: string;
  user_preferences?: EnhancedUserPreferences; // Enhanced preferences
  user_id?: string; // Optional since aiService will add it
}

// Enhanced user preferences structure for AI services
interface EnhancedUserPreferences {
  // Spiritual context - matches backend UserPreferences model
  tradition?: string; // christian, catholic, protestant, orthodox, etc.
  scripture_version?: string; // asv, bsb, kjv, niv, etc.
  communication_style?: string; // formal, conversational, gentle

  // Content preferences
  content_focus?: string[]; // scripture, devotionals, prayer, community, growth, comfort
  interests?: string[]; // scripture, devotionals, prayer, community, growth, comfort

  // User context
  display_name?: string;
  use_personalization?: boolean;

  // UI preferences that may affect content
  font_size?: string;
  language?: string;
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
  /**
   * Extract and format user preferences for AI services
   */
  private async getEnhancedUserPreferences(): Promise<EnhancedUserPreferences> {
    try {
      // Load comprehensive user data
      const userData = await userDataSyncService.loadAllLocalData();

      // Extract spiritual preferences
      const spiritual = userData.spiritualPreferences || {};

      // Extract user profile
      const profile = userData.profile || {};

      // Extract user preferences
      const userPrefs = userData.userPreferences || {};

      const enhanced: EnhancedUserPreferences = {
        // Spiritual context - these directly influence AI content generation
        tradition: spiritual.tradition,
        scripture_version: spiritual.scriptureVersion, // Convert to snake_case
        communication_style: spiritual.communicationStyle, // Convert to snake_case

        // Content preferences
        content_focus: spiritual.contentFocus, // Convert to snake_case
        interests: spiritual.interests,

        // User context for personalization
        display_name: profile.name || profile.nickname, // Convert to snake_case
        use_personalization: true, // Default to true if we have user data

        // UI preferences that may affect content
        font_size: userPrefs.fontSize, // Convert to snake_case
        language: userPrefs.language || "en",
      };

      // Remove undefined values to keep payload clean
      Object.keys(enhanced).forEach((key) => {
        if (enhanced[key as keyof EnhancedUserPreferences] === undefined) {
          delete enhanced[key as keyof EnhancedUserPreferences];
        }
      });

      // console.log("[aiService] Enhanced user preferences:", enhanced);
      return enhanced;
    } catch (error) {
      console.warn(
        "[aiService] Failed to load enhanced user preferences:",
        error
      );
      return {}; // Return empty object as fallback
    }
  }

  private async getAuthHeaders(): Promise<{ [key: string]: string }> {
    const user = await AsyncStorage.getItem("user");
    const userData = user ? JSON.parse(user) : null;

    let idToken = userData?.idToken;

    if (!idToken) {
      try {
        // Wait for auth state to be ready
        const currentUser = auth.currentUser;
        if (currentUser) {
          idToken = await currentUser.getIdToken();
        } else {
          // Wait a bit for auth state to initialize
          await new Promise((resolve) => setTimeout(resolve, 1000));
          const retryUser = auth.currentUser;
          if (retryUser) {
            idToken = await retryUser.getIdToken();
          }
        }
      } catch (error) {
        console.warn("Failed to get fresh Firebase token:", error);
      }
    }

    if (!idToken) {
      throw new Error(
        "No authentication token found. Please ensure you are signed in."
      );
    }

    // safe debug (show only prefix; remove after debugging)
    // console.log("[debug] auth header prefix:", idToken.slice(0, 12));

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
    // console.log("Backend response data:", JSON.stringify(data, null, 2));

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
   * Generate a prayer with enhanced user preferences
   */
  async generatePrayer(request: PrayerRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    // Add user_id from auth if not provided
    const stored = await AsyncStorage.getItem("user");
    const storedUser = stored ? JSON.parse(stored) : null;
    const userId = request.user_id || storedUser?.id || storedUser?.firebaseUid;

    // Get enhanced user preferences automatically
    const enhancedPrefs = await this.getEnhancedUserPreferences();

    // Map communication style to tone if not explicitly set
    let finalTone = request.tone;
    if (!finalTone && enhancedPrefs.communication_style) {
      const toneMapping: Record<string, string> = {
        formal: "liturgical",
        conversational: "conversational",
        gentle: "reverent",
      };
      finalTone = toneMapping[enhancedPrefs.communication_style] || "reverent";
    }

    // Use display name for personalization if requested
    let useNameInPrayer = request.use_name;
    if (useNameInPrayer && enhancedPrefs.use_personalization === false) {
      useNameInPrayer = false;
    }

    const requestWithEnhancedData = {
      ...request,
      tone: finalTone || request.tone || "reverent",
      use_name: useNameInPrayer,
      user_id: userId ? String(userId) : undefined,
      user_preferences: enhancedPrefs, // Include enhanced preferences
    };

    // console.log("[aiService] Prayer request with enhanced preferences:", {
    //   tone: requestWithEnhancedData.tone,
    //   tradition: enhancedPrefs.tradition,
    //   communication_style: enhancedPrefs.communication_style,
    //   use_personalization: enhancedPrefs.use_personalization,
    // });

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/prayers/generate`,
      {
        method: "POST",
        body: JSON.stringify(requestWithEnhancedData),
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
   * Generate commentary for verses with enhanced user preferences
   */
  async generateCommentary(request: CommentaryRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    // Add user_id from auth if not provided
    const stored = await AsyncStorage.getItem("user");
    const storedUser = stored ? JSON.parse(stored) : null;
    const userId = request.user_id || storedUser?.id || storedUser?.firebaseUid;

    // Get enhanced user preferences automatically
    const enhancedPrefs = await this.getEnhancedUserPreferences();

    const requestWithEnhancedData = {
      ...request,
      user_id: userId ? String(userId) : undefined,
      user_preferences: {
        ...enhancedPrefs,
        ...request.user_preferences, // Allow override of auto-detected preferences
      },
    };

    // console.log("[aiService] Commentary request with enhanced preferences:", {
    //   tradition: enhancedPrefs.tradition,
    //   communication_style: enhancedPrefs.communication_style,
    //   content_focus: enhancedPrefs.content_focus,
    //   scripture_version: enhancedPrefs.scripture_version,
    // });

    // console.log(
    //   "[aiService] Full request payload:",
    //   JSON.stringify(requestWithEnhancedData, null, 2)
    // );

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/commentary/generate`,
      {
        method: "POST",
        body: JSON.stringify(requestWithEnhancedData),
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

  /**
   * Generate personalized devotional content
   */
  async generatePersonalizedDevotional(request: any): Promise<any> {
    const headers = await this.getAuthHeaders();

    // Ensure user_id is present for AI service validation
    const stored = await AsyncStorage.getItem("user");
    const storedUser = stored ? JSON.parse(stored) : null;
    const inferredUserId =
      storedUser?.id || storedUser?.firebaseUid || storedUser?.user_id;

    const rawUserId = request.user_id || inferredUserId;
    const userIdString =
      rawUserId !== undefined && rawUserId !== null
        ? String(rawUserId)
        : undefined;
    if (!userIdString) {
      console.warn(
        "aiService.generatePersonalizedDevotional: no user_id could be inferred"
      );
    }

    // Get enhanced user preferences to include in request
    const enhancedPrefs = await this.getEnhancedUserPreferences();

    // Force longer content by making the request more explicit
    const payload = {
      ...request,
      user_id: userIdString,
      user_preferences: enhancedPrefs,
      length: request.length || "long",
      target_words: request.length === "extended" ? 1000 : 600,
      instructions:
        "Generate a comprehensive, detailed devotional with deep spiritual insights. Include multiple paragraphs, detailed explanations, and practical applications.",
    };

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/personalized-devotions/generate`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to generate personalized devotional");
    }

    const data = await response.json();
    return data;
  }

  /**
   * Get today's personalized devotional
   */
  async getTodaysPersonalizedDevotional(): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/personalized-devotions/today?length=long`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      throw new Error("Failed to get today's personalized devotional");
    }

    const data = await response.json();
    return data;
  }

  /**
   * Generate a sermon
   */
  async generateSermon(request: any): Promise<any> {
    const headers = await this.getAuthHeaders();

    // Ensure user_id is present for AI service validation
    const stored = await AsyncStorage.getItem("user");
    const storedUser = stored ? JSON.parse(stored) : null;
    const inferredUserId =
      storedUser?.id || storedUser?.firebaseUid || storedUser?.user_id;

    const rawUserId = request.user_id || inferredUserId;
    const userIdString =
      rawUserId !== undefined && rawUserId !== null
        ? String(rawUserId)
        : undefined;
    if (!userIdString) {
      console.warn("aiService.generateSermon: no user_id could be inferred");
    }

    // Get enhanced user preferences to include in request
    const enhancedPrefs = await this.getEnhancedUserPreferences();

    const payload = {
      ...request,
      user_id: userIdString,
      user_preferences: enhancedPrefs,
      include_sermon: true,
    };

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/sermons/generate`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to generate sermon");
    }

    const data = await response.json();
    return data;
  }

  /**
   * Regenerate today's personalized devotional (premium feature)
   */
  async regeneratePersonalizedDevotional(): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await this.fetchWithAuthRetry(
      `${BACKEND_URL}/api/ai/personalized-devotions/regenerate`,
      {
        method: "POST",
        body: JSON.stringify({
          length: "long",
          target_words: 600,
          instructions:
            "Generate a comprehensive, detailed devotional with deep spiritual insights. Include multiple paragraphs, detailed explanations, and practical applications.",
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to regenerate personalized devotional");
    }

    const data = await response.json();
    return data;
  }
}

export const aiService = new AIService();
export type {
  ChatRequest,
  CommentaryRequest,
  DevotionalRequest,
  OrchestrationRequest,
  PrayerRequest,
  ScriptureSearchRequest,
  StudyGuideRequest,
};
