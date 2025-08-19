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
  prayerType: string; // thanksgiving, petition, intercession, etc.
  topic?: string;
  verses?: string[];
}

interface CommentaryRequest {
  verse_reference: string;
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
   * Search for Bible verses using AI
   */
  async searchScripture(request: ScriptureSearchRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/ai/scripture/search`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    });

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

    const response = await fetch(`${BACKEND_URL}/api/ai/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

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

    const response = await fetch(`${BACKEND_URL}/api/ai/devotionals/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    });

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

    const response = await fetch(`${BACKEND_URL}/api/ai/prayers/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error("Failed to generate prayer");
    }

    const data = await response.json();
    return data.response;
  }

  /**
   * Generate commentary for verses
   */
  async generateCommentary(request: CommentaryRequest): Promise<any> {
    const headers = await this.getAuthHeaders();

    const response = await fetch(`${BACKEND_URL}/api/ai/commentary/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    });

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

    const response = await fetch(
      `${BACKEND_URL}/api/ai/study-guides/generate`,
      {
        method: "POST",
        headers,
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

    const response = await fetch(`${BACKEND_URL}/api/ai/orchestrate`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    });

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

    const response = await fetch(`${BACKEND_URL}/api/ai/health`, {
      method: "GET",
      headers,
    });

    if (!response.ok) {
      throw new Error("AI service health check failed");
    }

    const data = await response.json();
    return data.response;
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
