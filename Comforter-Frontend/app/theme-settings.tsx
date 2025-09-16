import { useTheme } from "@/contexts/ThemeContext";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function ThemeSettingsScreen() {
  const { theme, setTheme, colors } = useTheme();
  const router = useRouter();
  const background = colors.background;
  const text = colors.text;
  const secondary = colors.secondary;

  const handleBackPress = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // If there's no history to go back to (e.g., direct navigation or refresh),
      // navigate to the main screen
      router.push("/(tabs)");
    }
  };

  // Map 'auto' to 'System' for UI
  const handleThemeChange = (value: "light" | "dark" | "auto") => {
    setTheme(value);
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Theme</Text>
        <View style={styles.headerButtonPlaceholder} />
      </View>

      <View style={styles.content}>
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
    </View>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 16,
  },
  headerButtonPlaceholder: {
    width: 40,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
});
