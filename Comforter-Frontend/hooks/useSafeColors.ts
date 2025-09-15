import { useTheme } from "@/contexts/ThemeContext";
import { Appearance } from "react-native";
import { Colors } from "@/constants/Colors";

/**
 * Hook that provides safe, consistent colors with fallbacks
 * to prevent flashing of incorrect colors during theme transitions
 */
export const useSafeColors = () => {
  const { colors, isDark, isLoading } = useTheme();

  // Get system theme immediately to prevent flashing
  const systemIsDark = Appearance.getColorScheme() === "dark";

  // If still loading, use system theme as fallback to prevent flashing
  const effectiveIsDark = isLoading ? systemIsDark : isDark;
  const fallbackColors = effectiveIsDark ? Colors.dark : Colors.light;

  // Provide explicit fallbacks for critical colors
  const safeColors = {
    ...colors,
    text: colors.text || fallbackColors.text,
    secondaryText: colors.secondaryText || fallbackColors.secondaryText,
    mutedText: colors.mutedText || fallbackColors.mutedText,
    primary: colors.primary || fallbackColors.primary,
    background: colors.background || fallbackColors.background,
    surface: colors.surface || fallbackColors.surface,
    border: colors.border || fallbackColors.border,
    icon: colors.icon || fallbackColors.icon,
  };

  return {
    colors: safeColors,
    isDark: effectiveIsDark,
    isLoading,
  };
};
