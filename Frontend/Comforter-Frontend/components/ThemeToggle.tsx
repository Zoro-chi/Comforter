import React from "react";
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from "react-native";
import { useTheme } from "../contexts/ThemeContext";

interface ThemeToggleProps {
  style?: ViewStyle;
  size?: "small" | "medium" | "large";
  position?: "absolute" | "relative";
  showText?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  style,
  size = "medium",
  position = "absolute",
  showText = true,
}) => {
  const { colors, isDark, setTheme } = useTheme();

  const handleToggle = () => {
    setTheme(isDark ? "light" : "dark");
  };

  const sizeStyles = {
    small: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 16,
      minWidth: 60,
    },
    medium: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      minWidth: 80,
    },
    large: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 24,
      minWidth: 100,
    },
  };

  const textSizes = {
    small: 12,
    medium: 14,
    large: 16,
  };

  const containerStyle = [
    styles.container,
    {
      backgroundColor: colors.primary,
      position: position,
      ...sizeStyles[size],
    },
    position === "absolute" && styles.absolutePosition,
    style,
  ];

  return (
    <TouchableOpacity style={containerStyle} onPress={handleToggle}>
      <Text
        style={[
          styles.text,
          {
            fontSize: textSizes[size],
          },
        ]}
      >
        {showText ? (isDark ? "☀️ Light" : "🌙 Dark") : isDark ? "☀️" : "🌙"}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  absolutePosition: {
    top: 60,
    right: 10,
    zIndex: 1000,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "600",
    textAlign: "center",
  },
});
