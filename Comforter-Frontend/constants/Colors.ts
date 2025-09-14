/**
 * Comforter AI - Spiritual Color Palette
 *
 * Below are the colors that are used in the Comforter app. The design incorporates
 * spiritual and calming colors that reflect peace, comfort, and divine connection.
 *
 * Updated color scheme for enhanced spiritual companion experience
 */

// Light Theme Colors - Spiritual Lavender & Purple Palette
const primaryLight = "#5f3dc4"; // Deep spiritual purple
const accentLight = "#6c5ce7"; // Gentle lavender
const backgroundLight = "#f8f6ff"; // Soft lavender background
const surfaceLight = "#ffffff"; // Pure white surfaces
const textLight = "#2d1b69"; // Deep navy text
const borderLight = "rgba(95, 61, 196, 0.2)"; // Subtle purple borders
const cardLight = "rgba(255, 255, 255, 0.9)"; // Semi-transparent cards

// Dark Theme Colors - Deep Spiritual Palette
const primaryDark = "#6c5ce7"; // Bright spiritual purple
const accentDark = "#a29bfe"; // Lighter lavender accent
const backgroundDark = "#1a1a2e"; // Deep navy background
const surfaceDark = "rgba(108, 92, 231, 0.15)"; // Subtle purple surfaces
const textDark = "#f8f6ff"; // Soft lavender text
const borderDark = "rgba(248, 246, 255, 0.2)"; // Gentle borders
const cardDark = "rgba(108, 92, 231, 0.15)"; // Subtle purple cards

export const Colors = {
  light: {
    text: textLight,
    background: backgroundLight,
    tint: primaryLight,
    accent: accentLight,
    primary: primaryLight,
    secondary: accentLight,
    secondaryText: "rgba(45, 27, 105, 0.8)", // Dedicated secondary text color
    mutedText: "rgba(45, 27, 105, 0.7)", // For descriptions and captions
    border: borderLight,
    icon: primaryLight,
    tabIconDefault: "rgba(45, 27, 105, 0.6)",
    tabIconSelected: primaryLight,
    surface: surfaceLight,
    card: cardLight,
    notification: accentLight,
    error: "#e17055", // Soft coral error
    success: "#00b894", // Peaceful green
    warning: "#fdcb6e", // Gentle yellow
    info: "#74b9ff", // Soft blue
    // Spiritual gradient colors
    gradientStart: "#f8f6ff",
    gradientMid: "#e8e3ff",
    gradientEnd: "#ddd4ff",
    // Social media brand colors
    google: "#EA4335",
    facebook: "#1877F2",
    instagram: "#E4405F",
  },
  dark: {
    text: textDark,
    background: backgroundDark,
    tint: primaryDark,
    accent: accentDark,
    primary: primaryDark,
    secondary: accentDark,
    secondaryText: "rgba(248, 246, 255, 0.8)", // Dedicated secondary text color
    mutedText: "rgba(248, 246, 255, 0.7)", // For descriptions and captions
    border: borderDark,
    icon: primaryDark,
    tabIconDefault: "rgba(248, 246, 255, 0.6)",
    tabIconSelected: textDark,
    surface: surfaceDark,
    card: cardDark,
    notification: accentDark,
    error: "#e84393", // Soft pink error
    success: "#00b894", // Peaceful green
    warning: "#fdcb6e", // Gentle yellow
    info: "#74b9ff", // Soft blue
    // Spiritual gradient colors
    gradientStart: "#1a1a2e",
    gradientMid: "#16213e",
    gradientEnd: "#0f3460",
    // Social media brand colors (same for both themes)
    google: "#EA4335",
    facebook: "#1877F2",
    instagram: "#E4405F",
  },
};
