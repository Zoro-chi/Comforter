import { useTheme } from "@/contexts/ThemeContext";

/**
 * Hook that provides safe, consistent colors with fallbacks
 * to prevent flashing of incorrect colors during theme transitions
 */
export const useSafeColors = () => {
  const { colors, isDark, isLoading } = useTheme();

  // Provide explicit fallbacks for critical colors
  const safeColors = {
    ...colors,
    text: colors.text || (isDark ? "#f8f6ff" : "#2d1b69"),
    secondaryText:
      colors.secondaryText ||
      (isDark ? "rgba(248, 246, 255, 0.8)" : "rgba(45, 27, 105, 0.8)"),
    mutedText:
      colors.mutedText ||
      (isDark ? "rgba(248, 246, 255, 0.7)" : "rgba(45, 27, 105, 0.7)"),
    primary: colors.primary || (isDark ? "#6c5ce7" : "#5f3dc4"),
    background: colors.background || (isDark ? "#1a1a2e" : "#f8f6ff"),
  };

  return {
    colors: safeColors,
    isDark,
    isLoading,
  };
};
