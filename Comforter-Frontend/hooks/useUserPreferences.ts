import { useAuth } from "@/contexts/AuthContext";
import { loadAnonymousPreferences } from "@/services/anonymousService";
import {
  userDataSyncService,
  preferenceEventEmitter,
} from "@/services/userDataSyncService";
import { useEffect, useState } from "react";

export interface UserPreferences {
  spiritualPreferences?: {
    tradition?: string;
    scriptureVersion?: string;
    communicationStyle?: string;
    contentFocus?: string[];
    interests?: string[];
  };
  userProfile?: {
    name?: string;
    nickname?: string;
    age?: string;
    gender?: string;
    email?: string;
    firebaseUid?: string;
    isAnonymous?: boolean;
    authMethod?: string;
  };
  userPreferences?: {
    themePreference?: string;
    notificationsEnabled?: boolean;
    language?: string;
    fontSize?: string;
    [key: string]: any;
  };
}

/**
 * Get the display name for a translation code
 */
export function getTranslationDisplayName(translationCode: string): string {
  const displayNames: Record<string, string> = {
    ASV: "American Standard Version",
    BSB: "Berean Study Bible",
    KJV: "King James Version",
    NIV: "New International Version",
    ESV: "English Standard Version",
    NASB: "New American Standard Bible",
  };

  return displayNames[translationCode] || translationCode;
}

/**
 * Hook to get user preferences from authenticated user or anonymous local storage
 */
export function useUserPreferences() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const loadPreferences = async () => {
    try {
      setIsLoading(true);

      // Try to load comprehensive data from sync service first
      try {
        const comprehensiveData = await userDataSyncService.loadAllLocalData();
        const combinedPreferences: UserPreferences = {
          userProfile: comprehensiveData.profile,
          spiritualPreferences: comprehensiveData.spiritualPreferences,
          userPreferences: comprehensiveData.userPreferences,
        };
        setPreferences(combinedPreferences);
        console.log(
          "useUserPreferences: Loaded comprehensive data successfully"
        );
        return;
      } catch (syncError) {
        console.warn(
          "useUserPreferences: Failed to load comprehensive data, falling back",
          syncError
        );
      }

      // Fallback to existing logic
      if (user?.preferences) {
        // Use authenticated user preferences
        setPreferences(user.preferences as UserPreferences);
      } else {
        // Try to load anonymous preferences
        const anonPrefs = await loadAnonymousPreferences();
        setPreferences(anonPrefs || null);
      }
    } catch (error) {
      console.warn(
        "useUserPreferences: Failed to load user preferences:",
        error
      );
      setPreferences(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPreferences();
  }, [user, refreshTrigger]);

  // Subscribe to preference change events
  useEffect(() => {
    const unsubscribe = preferenceEventEmitter.subscribe(() => {
      console.log(
        "useUserPreferences: Preference change detected, refreshing..."
      );
      setRefreshTrigger((prev) => prev + 1);
    });

    return unsubscribe;
  }, []);

  return {
    preferences,
    isLoading,
  };
}

/**
 * Hook to get the user's preferred scripture translation
 * Returns the user's preferred translation or 'KJV' as default
 */
export function usePreferredTranslation(): string {
  const { preferences, isLoading } = useUserPreferences();

  if (isLoading) {
    return "KJV"; // Default while loading
  }

  const scriptureVersion = preferences?.spiritualPreferences?.scriptureVersion;

  // Map user preferences to backend-supported translations
  const translationMap: Record<string, string> = {
    asv: "ASV",
    bsb: "BSB",
    kjv: "KJV",
    niv: "NIV",
    esv: "KJV", // Fallback to KJV if ESV not available
    nasb: "KJV", // Fallback to KJV if NASB not available
  };

  return translationMap[scriptureVersion || ""] || "KJV";
}

/**
 * Hook to get user's spiritual preferences specifically
 */
export function useSpiritualPreferences() {
  const { preferences, isLoading } = useUserPreferences();

  return {
    spiritualPreferences: preferences?.spiritualPreferences || {},
    isLoading,
  };
}

/**
 * Hook to get and set the user's preferred font size
 */
export function useFontSize() {
  const { preferences, isLoading } = useUserPreferences();

  // Default font size is 'medium'
  const fontSize = preferences?.userPreferences?.fontSize || "medium";

  // Font size mapping
  const fontSizeMap: Record<string, number> = {
    small: 15,
    medium: 17,
    large: 19,
    xlarge: 21,
  };

  const fontSizeValue = fontSizeMap[fontSize] || fontSizeMap.medium;

  return {
    fontSize,
    fontSizeValue,
    isLoading,
  };
}
