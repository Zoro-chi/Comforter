import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useToast } from "@/hooks/useToast";
import { useTheme } from "@/contexts/ThemeContext";

export const ToastDemo: React.FC = () => {
  const toast = useToast();
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.text }]}>Toast Demo</Text>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: "#10B981" }]}
        onPress={() =>
          toast.success("Operation completed successfully!", "Success")
        }
      >
        <Text style={styles.buttonText}>Success Toast</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: "#EF4444" }]}
        onPress={() => toast.error("Something went wrong!", "Error")}
      >
        <Text style={styles.buttonText}>Error Toast</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: "#F59E0B" }]}
        onPress={() =>
          toast.warning(
            "This verse is already saved to your prayers",
            "Already Saved"
          )
        }
      >
        <Text style={styles.buttonText}>Warning Toast</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: "#3B82F6" }]}
        onPress={() => toast.info("Here is some information", "Info")}
      >
        <Text style={styles.buttonText}>Info Toast</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.primary }]}
        onPress={() =>
          toast.custom({
            type: "success",
            message: "Verse saved successfully!",
            title: "Saved to Prayers",
            duration: 6000,
            action: {
              label: "View",
              onPress: () => console.log("View prayers tapped!"),
            },
          })
        }
      >
        <Text style={styles.buttonText}>Toast with Action</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
    textAlign: "center",
  },
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "500",
  },
});
