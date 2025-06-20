/**
 * Comforter AI - Color Palette
 *
 * Below are the colors that are used in the Comforter app. The design incorporates
 * subtle Christian-inspired accents with a minimalist look, reflecting calmness and warmth.
 *
 * Color scheme based on UI/UX specifications from screens.md
 */

// Light Theme Colors
const primaryLight = "#62466B"; // Accent 1 (Soft Plum)
const accentLight = "#E8B66B"; // Accent 2 (Warm Gold)
const backgroundLight = "#F5F5F5"; // Primary Background (soft neutral)
const textLight = "#2A2A2A"; // Text (Dark)
const borderLight = "#D8D8D8"; // Borders / UI Elements

// Dark Theme Colors
const primaryDark = "#4C3A53"; // Accent 1 (Deep Plum)
const accentDark = "#C99A5B"; // Accent 2 (Golden Bronze)
const backgroundDark = "#1F1F1F"; // Primary Background (Dark Gray)
const textDark = "#F0F0F0"; // Text (Light)
const borderDark = "#3A3A3A"; // Borders / UI Elements

export const Colors = {
  light: {
    text: textLight,
    background: backgroundLight,
    tint: primaryLight,
    accent: accentLight,
    primary: primaryLight,
    secondary: accentLight,
    border: borderLight,
    icon: primaryLight,
    tabIconDefault: "#8A7A8A",
    tabIconSelected: primaryLight,
    surface: "#FFFFFF",
    card: "#FFFFFF",
    notification: accentLight,
    error: "#D32F2F",
    success: "#4CAF50",
    warning: "#FF9800",
    info: "#2196F3",
  },
  dark: {
    text: textDark,
    background: backgroundDark,
    tint: primaryDark,
    accent: accentDark,
    primary: primaryDark,
    secondary: accentDark,
    border: borderDark,
    icon: primaryDark,
    tabIconDefault: "#8A7A8A",
    tabIconSelected: textDark,
    surface: "#2A2A2A",
    card: "#2A2A2A",
    notification: accentDark,
    error: "#F44336",
    success: "#4CAF50",
    warning: "#FF9800",
    info: "#2196F3",
  },
};
