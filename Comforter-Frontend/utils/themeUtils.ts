import { Platform } from "react-native";

/**
 * Utility to get initial theme preference synchronously when possible
 * This helps prevent theme flashing on app startup
 */
export const getInitialThemeSync = (): "light" | "dark" | "auto" | null => {
  // On web platforms, we can try to read from localStorage synchronously
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.localStorage
  ) {
    try {
      const stored = window.localStorage.getItem("comforter_theme_preference");
      if (stored && ["light", "dark", "auto"].includes(stored)) {
        return stored as "light" | "dark" | "auto";
      }
    } catch (error) {
      // Ignore errors, fallback to async loading
    }
  }

  return null;
};
