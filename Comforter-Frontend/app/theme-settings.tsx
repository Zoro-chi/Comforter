import { useTheme } from "@/contexts/ThemeContext";
import { Stack } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function ThemeSettingsScreen() {
  const { theme, setTheme, colors } = useTheme();
  const background = colors.background;
  const text = colors.text;
  const secondary = colors.secondary;

  // Map 'auto' to 'System' for UI
  const handleThemeChange = (value: "light" | "dark" | "auto") => {
    setTheme(value);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: "Theme",
          headerBackTitle: "Settings",
          headerShown: true,
        }}
      />
      <View style={[styles.container, { backgroundColor: background }]}>
        {/* <Text style={[styles.title, { color: text }]}>Theme Settings</Text> */}
        <Text style={[styles.subtitle, { color: secondary }]}>
          Choose your preferred appearance mode.
        </Text>
        <View style={styles.optionsRow}>
          <TouchableOpacity
            style={[
              styles.optionButton,
              theme === "light" && styles.selectedOption,
            ]}
            onPress={() => handleThemeChange("light")}
            activeOpacity={0.8}
          >
            <Text style={[styles.optionText, { color: text }]}>Light</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.optionButton,
              theme === "dark" && styles.selectedOption,
            ]}
            onPress={() => handleThemeChange("dark")}
            activeOpacity={0.8}
          >
            <Text style={[styles.optionText, { color: text }]}>Dark</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.optionButton,
              theme === "auto" && styles.selectedOption,
            ]}
            onPress={() => handleThemeChange("auto")}
            activeOpacity={0.8}
          >
            <Text style={[styles.optionText, { color: text }]}>System</Text>
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 16,
    marginTop: 32,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 32,
    textAlign: "center",
  },
  optionsRow: {
    flexDirection: "row",
    gap: 16,
    marginTop: 16,
  },
  optionButton: {
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#888",
    marginHorizontal: 4,
  },
  selectedOption: {
    borderColor: "#7C3AED",
    backgroundColor: "#7C3AED22",
  },
  optionText: {
    fontSize: 18,
    fontWeight: "500",
  },
});
