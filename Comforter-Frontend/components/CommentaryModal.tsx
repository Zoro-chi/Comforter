import { useTheme } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Markdown from "react-native-markdown-display";

interface CommentaryModalProps {
  visible: boolean;
  onClose: () => void;
  commentary: string;
  isLoading: boolean;
  title?: string;
}

const CommentaryModal = ({
  visible,
  onClose,
  commentary,
  isLoading,
  title = "AI Commentary",
}: CommentaryModalProps) => {
  // Theme colors
  const { colors } = useTheme();
  const surface = colors.surface;
  const primary = colors.primary;
  const text = colors.text;

  // Determine close button text color for dark mode
  const closeTextColor =
    colors.background === "#18181B" || colors.background === "#1a1a2e"
      ? "#fff"
      : surface;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderWidth: 1,
            },
          ]}
        >
          <View style={styles.modalHeader}>
            <Feather name="book-open" size={24} color={primary} />
            <Text style={[styles.modalTitle, { color: text }]}>{title}</Text>
          </View>

          <ScrollView style={styles.modalScrollView}>
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={primary} />
                <Text style={[styles.loadingText, { color: text }]}>
                  Preparing spiritual insights...
                </Text>
              </View>
            ) : (
              <Markdown
                style={{
                  body: { ...styles.modalText, color: text },
                }}
              >
                {commentary}
              </Markdown>
            )}
          </ScrollView>

          <TouchableOpacity
            style={[styles.closeButton, { backgroundColor: primary }]}
            onPress={onClose}
          >
            <Text style={[styles.closeButtonText, { color: closeTextColor }]}>
              Close
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    borderRadius: 20,
    padding: 24,
    width: "90%",
    maxHeight: "80%",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginLeft: 8,
  },
  modalScrollView: {
    maxHeight: 300,
    marginBottom: 20,
  },
  modalText: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: "left",
  },
  loadingContainer: {
    alignItems: "center",
    paddingVertical: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    fontStyle: "italic",
  },
  closeButton: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: "center",
    alignSelf: "center",
  },
  closeButtonText: {
    fontWeight: "600",
    fontSize: 16,
  },
});

export default CommentaryModal;
