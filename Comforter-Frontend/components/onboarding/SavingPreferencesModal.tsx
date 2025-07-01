import React from "react";
import { View, Text, StyleSheet, Modal, ActivityIndicator } from "react-native";
import { useTheme } from "@/contexts/ThemeContext";

interface SavingPreferencesModalProps {
  visible: boolean;
  onRequestClose?: () => void;
}

export default function SavingPreferencesModal({
  visible,
  onRequestClose,
}: SavingPreferencesModalProps) {
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: colors.surface }]}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.spinner}
          />
          <Text style={[styles.title, { color: colors.text }]}>
            Saving Your Preferences
          </Text>
          <Text style={[styles.subtitle, { color: colors.text }]}>
            Just a moment while we personalize your experience...
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    margin: 32,
    padding: 32,
    borderRadius: 16,
    alignItems: "center",
    maxWidth: 320,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  spinner: {
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
});
