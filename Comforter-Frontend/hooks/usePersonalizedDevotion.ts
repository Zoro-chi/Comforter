import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { aiService } from "@/services/aiService";
import { useSpiritualPreferences } from "@/hooks/useUserPreferences";
import { useAuth } from "@/contexts/AuthContext";

// Storage keys for caching
const DEVOTIONAL_CACHE_PREFIX = "devotional_cache_";
const CACHE_EXPIRY_HOURS = 24; // Cache for 24 hours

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
  video?: {
    videoId: string;
    title: string;
    url: string;
    thumbnail?: string;
    channelTitle?: string;
    channelThumbnail?: string;
    description?: string;
  };
}

export interface SermonResponse {
  title: string;
  scripture_references: string[];
  sermon_outline: string;
  sermon_full_text: string;
  key_points: string[];
  applications: string[];
}

// Helper functions for caching
const getCacheKey = (userId: string, date: string) =>
  `${DEVOTIONAL_CACHE_PREFIX}${userId}_${date}`;

const isCacheValid = (cacheTime: number): boolean => {
  const now = new Date().getTime();
  const hoursElapsed = (now - cacheTime) / (1000 * 60 * 60);
  return hoursElapsed < CACHE_EXPIRY_HOURS;
};

const getCachedDevotional = async (
  userId: string,
  date: string
): Promise<PersonalizedDevotionalResponse | null> => {
  try {
    const cacheKey = getCacheKey(userId, date);
    const cachedData = await AsyncStorage.getItem(cacheKey);

    if (cachedData) {
      const { devotional, cacheTime } = JSON.parse(cachedData);

      if (isCacheValid(cacheTime)) {
        console.log(`Using cached devotional for ${date}`);
        return devotional;
      } else {
        // Cache expired, remove it
        await AsyncStorage.removeItem(cacheKey);
      }
    }
  } catch (error) {
    console.error("Error reading devotional cache:", error);
  }

  return null;
};

const setCachedDevotional = async (
  userId: string,
  date: string,
  devotional: PersonalizedDevotionalResponse
): Promise<void> => {
  try {
    const cacheKey = getCacheKey(userId, date);
    const cacheData = {
      devotional,
      cacheTime: new Date().getTime(),
    };

    await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheData));
    console.log(`Cached devotional for ${date}`);
  } catch (error) {
    console.error("Error caching devotional:", error);
  }
};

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

  const getTodaysDevotional = async (
    forceRefresh: boolean = false
  ): Promise<PersonalizedDevotionalResponse> => {
    setIsLoading(true);
    setError(null);

    try {
      const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format

      // Check if user is available
      if (!user?.id) {
        throw new Error("User not authenticated");
      }

      // Try to get from cache first (unless forcing refresh)
      if (!forceRefresh) {
        const cachedDevotional = await getCachedDevotional(
          String(user.id),
          today
        );
        if (cachedDevotional) {
          console.log("Using cached devotional");
          setTodaysDevotional(cachedDevotional);
          setIsLoading(false);
          return cachedDevotional;
        }
      } else {
        console.log("Force refresh - bypassing cache");
        // Clear existing cache
        const cacheKey = getCacheKey(String(user.id), today);
        await AsyncStorage.removeItem(cacheKey);
      }

      // If not in cache, fetch from API
      console.log("Fetching fresh devotional from API for", today);
      const response = await aiService.getTodaysPersonalizedDevotional();
      const devotionalData = response.devotional;

      console.log(
        "Fresh API response:",
        JSON.stringify(devotionalData, null, 2)
      );

      // Cache the result
      await setCachedDevotional(String(user.id), today, devotionalData);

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

  const regenerateDevotional =
    async (): Promise<PersonalizedDevotionalResponse> => {
      setIsLoading(true);
      setError(null);

      try {
        // Clear cached devotional for today
        const today = new Date().toISOString().split("T")[0];
        if (user?.id) {
          const cacheKey = getCacheKey(String(user.id), today);
          await AsyncStorage.removeItem(cacheKey);
        }

        const response = await aiService.regeneratePersonalizedDevotional();
        const devotionalData = response.devotional;

        // Cache the new result
        if (user?.id) {
          await setCachedDevotional(String(user.id), today, devotionalData);
        }

        setTodaysDevotional(devotionalData);
        setIsLoading(false);
        return devotionalData;
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.detail ||
          err.message ||
          "Failed to regenerate devotional";
        setError(errorMessage);
        setIsLoading(false);
        throw new Error(errorMessage);
      }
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
    regenerateDevotional,
    generateDevotionalWithSermon,
    clearError,
  };
};

export default usePersonalizedDevotion;
