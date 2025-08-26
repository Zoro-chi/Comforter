import { useState, useEffect } from "react";
import { aiService } from "@/services/aiService";
import { useSpiritualPreferences } from "@/hooks/useUserPreferences";
import { useAuth } from "@/contexts/AuthContext";

export interface PersonalizedDevotionalRequest {
  theme?: string;
  length: "short" | "medium" | "long" | "extended";
  include_sermon?: boolean;
  reading_history?: string[];
  recent_chat_topics?: string[];
  prayer_requests?: string[];
  current_life_season?: string;
  preferred_themes?: string[];
  reading_frequency?: "daily" | "weekly" | "occasional";
  last_devotional_date?: string;
}

export interface PersonalizedDevotionalResponse {
  title: string;
  anchor_verse?: string;
  daily_theme?: string;
  scripture_references: string[];
  opening_prayer?: string;
  devotional_text: string;
  reflection_questions: string[];
  action_step?: string;
  prayer_points: string[];
  sermon_outline?: string;
  sermon_full_text?: string;
  closing_prayer?: string;
  next_suggested_reading?: string[];
}

export interface SermonResponse {
  title: string;
  scripture_references: string[];
  sermon_outline: string;
  sermon_full_text: string;
  key_points: string[];
  applications: string[];
}

export const usePersonalizedDevotion = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [todaysDevotional, setTodaysDevotional] =
    useState<PersonalizedDevotionalResponse | null>(null);
  const { user } = useAuth();
  const { spiritualPreferences } = useSpiritualPreferences();

  const generatePersonalizedDevotional = async (
    request: PersonalizedDevotionalRequest
  ): Promise<PersonalizedDevotionalResponse> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await aiService.generatePersonalizedDevotional({
        user_id: user?.id,
        ...request,
      });

      const devotionalData = response.devotional;
      setIsLoading(false);
      return devotionalData;
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.detail ||
        err.message ||
        "Failed to generate devotional";
      setError(errorMessage);
      setIsLoading(false);
      throw new Error(errorMessage);
    }
  };

  const getTodaysDevotional =
    async (): Promise<PersonalizedDevotionalResponse> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await aiService.getTodaysPersonalizedDevotional();
        const devotionalData = response.devotional;

        setTodaysDevotional(devotionalData);
        setIsLoading(false);
        return devotionalData;
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.detail ||
          err.message ||
          "Failed to get today's devotional";
        setError(errorMessage);
        setIsLoading(false);
        throw new Error(errorMessage);
      }
    };

  const generateSermon = async (
    request: PersonalizedDevotionalRequest
  ): Promise<SermonResponse> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await aiService.generateSermon({
        user_id: user?.id,
        ...request,
        include_sermon: true,
      });

      const sermonData = response.sermon;
      setIsLoading(false);
      return sermonData;
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.detail ||
        err.message ||
        "Failed to generate sermon";
      setError(errorMessage);
      setIsLoading(false);
      throw new Error(errorMessage);
    }
  };

  const generateQuickDevotional = async (
    theme?: string
  ): Promise<PersonalizedDevotionalResponse> => {
    // Generate a quick devotional with user's default preferences
    const request: PersonalizedDevotionalRequest = {
      theme: theme || "Daily spiritual nourishment",
      length: "medium",
      include_sermon: false,
      reading_frequency: "daily",
      preferred_themes: spiritualPreferences?.interests || [],
    };

    return generatePersonalizedDevotional(request);
  };

  const generateDevotionalWithSermon = async (
    theme?: string
  ): Promise<PersonalizedDevotionalResponse> => {
    // Generate devotional with sermon for pastors/teachers
    const request: PersonalizedDevotionalRequest = {
      theme: theme || "Weekly message preparation",
      length: "extended",
      include_sermon: true,
      reading_frequency: "weekly",
    };

    return generatePersonalizedDevotional(request);
  };

  // Auto-fetch today's devotional on hook initialization
  useEffect(() => {
    if (user?.id && !todaysDevotional) {
      getTodaysDevotional().catch(console.error);
    }
  }, [user?.id]);

  const clearError = () => setError(null);

  return {
    // State
    isLoading,
    error,
    todaysDevotional,

    // Actions
    generatePersonalizedDevotional,
    getTodaysDevotional,
    generateSermon,
    generateQuickDevotional,
    generateDevotionalWithSermon,
    clearError,
  };
};

export default usePersonalizedDevotion;
