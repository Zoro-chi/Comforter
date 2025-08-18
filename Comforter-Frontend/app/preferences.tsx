import { Toast } from "@/components/ui/Toast";
import {
  COMMUNICATION_STYLES,
  CONTENT_FOCUS_OPTIONS,
  SCRIPTURE_PREFERENCES,
  SPIRITUAL_INTERESTS,
  SPIRITUAL_TRADITIONS,
} from "@/constants/SpiritualPreferenceOptions";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { userService } from "@/services/userService";
import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function PreferencesScreen() {
  const { user, updateAnonymousPreferences, signOut } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  // Defensive: ensure preferences object exists
  const preferences = (user?.preferences as any) || {};
  const spiritual =
    (preferences && (preferences as any).spiritualPreferences) || {};

  // State for all fields
  const [tradition, setTradition] = useState<string>(spiritual.tradition || "");
  const [scriptureVersion, setScriptureVersion] = useState<string>(
    spiritual.scriptureVersion || "kjv"
  );
  const [communicationStyle, setCommunicationStyle] = useState<string>(
    spiritual.communicationStyle || ""
  );
  const [contentFocus, setContentFocus] = useState<string[]>(
    spiritual.contentFocus || []
  );
  const [interests, setInterests] = useState<string[]>(
    spiritual.interests || []
  );
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type?: "success" | "error" | "info";
    visible: boolean;
  }>({ message: "", type: "info", visible: false });

  // Multi-select toggle
  const toggleSelection = (
    array: string[],
    value: string,
    setter: (arr: string[]) => void
  ) => {
    if (array.includes(value)) {
      setter(array.filter((item) => item !== value));
    } else {
      setter([...array, value]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const newPrefs = {
        ...preferences,
        spiritualPreferences: {
          ...spiritual,
          tradition,
          scriptureVersion,
          communicationStyle,
          contentFocus,
          interests,
        },
      };
      if (user && user.anonUserId) {
        await updateAnonymousPreferences(newPrefs);
        // Invalidate Bible queries so UI updates immediately
        queryClient.invalidateQueries({ queryKey: ["books"] });
        queryClient.invalidateQueries({ queryKey: ["chapters"] });
        queryClient.invalidateQueries({ queryKey: ["verses"] });
      } else if (user) {
        await userService.updateUserPreferences({ preferences: newPrefs });
        // Invalidate Bible queries so UI updates immediately
        queryClient.invalidateQueries({ queryKey: ["books"] });
        queryClient.invalidateQueries({ queryKey: ["chapters"] });
        queryClient.invalidateQueries({ queryKey: ["verses"] });
      }
      setToast({
        message: "Your preferences have been updated.",
        type: "success",
        visible: true,
      });
      setTimeout(() => setToast((t) => ({ ...t, visible: false })), 2000);
      setTimeout(() => router.back(), 1200);
    } catch (e) {
      setToast({
        message: "Failed to save preferences.",
        type: "error",
        visible: true,
      });
      setTimeout(() => setToast((t) => ({ ...t, visible: false })), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: "Preferences",
          headerBackTitle: "Settings",
          headerShown: true,
        }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ padding: 40 }}
      >
        {/* <Text style={[styles.title, { color: colors.text }]}>Preferences</Text> */}
        {/* Tradition */}
        <Text style={[styles.label, { color: colors.secondary }]}>
          Spiritual Tradition
        </Text>
        <View style={styles.optionsColumn}>
          {SPIRITUAL_TRADITIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.optionCard,
                tradition === opt.value && styles.selectedOptionCard,
                {
                  borderColor:
                    tradition === opt.value ? colors.primary : colors.border,
                  backgroundColor:
                    tradition === opt.value
                      ? colors.primary + "20"
                      : colors.surface,
                },
              ]}
              onPress={() => setTradition(opt.value)}
              activeOpacity={0.8}
            >
              <Text style={styles.optionIcon}>{opt.icon}</Text>
              <View style={styles.optionTextWrap}>
                <Text style={[styles.optionLabel, { color: colors.text }]}>
                  {opt.label}
                </Text>
                <Text
                  style={[
                    styles.optionDescription,
                    { color: colors.secondary },
                  ]}
                >
                  {opt.description}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
        {/* Scripture Version */}
        <Text
          style={[styles.label, { color: colors.secondary, marginTop: 32 }]}
        >
          Scripture Version
        </Text>
        <View style={styles.optionsRow}>
          {SCRIPTURE_PREFERENCES.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.optionButton,
                scriptureVersion === opt.value && styles.selectedOption,
                {
                  borderColor:
                    scriptureVersion === opt.value
                      ? colors.primary
                      : colors.border,
                  backgroundColor:
                    scriptureVersion === opt.value
                      ? colors.primary + "22"
                      : colors.surface,
                },
              ]}
              onPress={() => setScriptureVersion(opt.value)}
              activeOpacity={0.8}
            >
              <Text style={{ color: colors.text }}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Communication Style */}
        <Text
          style={[styles.label, { color: colors.secondary, marginTop: 32 }]}
        >
          Communication Style
        </Text>
        <View style={styles.optionsRow}>
          {COMMUNICATION_STYLES.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.optionButton,
                communicationStyle === opt.value && styles.selectedOption,
                {
                  borderColor:
                    communicationStyle === opt.value
                      ? colors.primary
                      : colors.border,
                  backgroundColor:
                    communicationStyle === opt.value
                      ? colors.primary + "22"
                      : colors.surface,
                },
              ]}
              onPress={() => setCommunicationStyle(opt.value)}
              activeOpacity={0.8}
            >
              <Text style={{ color: colors.text }}>
                {opt.icon} {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Content Focus (multi-select) */}
        <Text
          style={[styles.label, { color: colors.secondary, marginTop: 32 }]}
        >
          Content Focus
        </Text>
        <View style={styles.optionsRow}>
          {CONTENT_FOCUS_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.optionButton,
                contentFocus.includes(opt.value) && styles.selectedOption,
                {
                  borderColor: contentFocus.includes(opt.value)
                    ? colors.primary
                    : colors.border,
                  backgroundColor: contentFocus.includes(opt.value)
                    ? colors.primary + "22"
                    : colors.surface,
                },
              ]}
              onPress={() =>
                toggleSelection(contentFocus, opt.value, setContentFocus)
              }
              activeOpacity={0.8}
            >
              <Text style={{ color: colors.text }}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Spiritual Interests (multi-select) */}
        <Text
          style={[styles.label, { color: colors.secondary, marginTop: 32 }]}
        >
          Spiritual Interests
        </Text>
        <View style={styles.interestsGrid}>
          {SPIRITUAL_INTERESTS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.interestChip,
                interests.includes(opt.value) && styles.selectedInterest,
                {
                  borderColor: interests.includes(opt.value)
                    ? colors.primary
                    : colors.border,
                  backgroundColor: interests.includes(opt.value)
                    ? colors.primary + "22"
                    : colors.surface,
                },
              ]}
              onPress={() =>
                toggleSelection(interests, opt.value, setInterests)
              }
              activeOpacity={0.8}
            >
              <Text style={styles.interestIcon}>{opt.icon}</Text>
              <Text style={[styles.interestLabel, { color: colors.text }]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: colors.primary }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.8}
        >
          <Text style={styles.saveButtonText}>
            {saving ? "Saving..." : "Save Preferences"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
      <Toast
        message={toast.message}
        type={toast.type}
        visible={toast.visible}
      />
    </>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 24,
    marginTop: 32,
    alignSelf: "center",
  },
  label: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 8,
    marginTop: 8,
    alignSelf: "flex-start",
  },
  optionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 8,
  },
  optionsColumn: {
    flexDirection: "column",
    gap: 12,
    marginBottom: 8,
  },
  optionButton: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#888",
    marginHorizontal: 2,
    marginBottom: 8,
    backgroundColor: "transparent",
  },
  selectedOption: {
    borderColor: "#7C3AED",
    backgroundColor: "#7C3AED44",
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#888",
    marginBottom: 8,
    backgroundColor: "transparent",
  },
  selectedOptionCard: {
    borderColor: "#7C3AED",
    backgroundColor: "#7C3AED44",
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  optionIcon: {
    fontSize: 24,
    marginRight: 16,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  optionDescription: {
    fontSize: 14,
    marginTop: 2,
  },
  interestsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 8,
  },
  interestChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 2,
    minWidth: 120,
    marginBottom: 8,
    borderColor: "#888",
    backgroundColor: "transparent",
  },
  selectedInterest: {
    borderColor: "#7C3AED",
    backgroundColor: "#7C3AED44",
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  interestIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  interestLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  saveButton: {
    marginTop: 40,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignSelf: "center",
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
});
