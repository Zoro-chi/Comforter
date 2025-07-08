import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

export type ToastType = "success" | "error" | "info";

interface ToastProps {
  message: string;
  type?: ToastType;
  visible: boolean;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = "info",
  visible,
}) => {
  const { colors, isDark } = useTheme();
  if (!visible) return null;
  let bgColor = colors.primary;
  if (type === "success") bgColor = colors.success;
  if (type === "error") bgColor = colors.error;
  if (type === "info") bgColor = colors.info;
  // Use a border color that contrasts with the background
  const borderColor = isDark ? colors.surface : colors.primary;
  return (
    <View style={[styles.toast, { backgroundColor: bgColor, borderColor }]}>
      <Text style={[styles.toastText, { color: colors.background }]}>
        {message}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    bottom: 40,
    left: 24,
    right: 24,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: "center",
    zIndex: 1000,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  toastText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
