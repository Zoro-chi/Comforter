import React, { useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { ToastConfig, ToastType } from "@/types/toast";

interface ToastItemProps {
  toast: ToastConfig;
  onHide: () => void;
}

export const ToastItem: React.FC<ToastItemProps> = ({ toast, onHide }) => {
  const translateY = useSharedValue(-100);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Animate in
    translateY.value = withSpring(0, { damping: 15, stiffness: 150 });
    opacity.value = withTiming(1, { duration: 300 });
  }, []);

  const hideToast = () => {
    // Animate out
    translateY.value = withTiming(-100, { duration: 250 });
    opacity.value = withTiming(0, { duration: 250 }, () => {
      runOnJS(onHide)();
    });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const getToastStyle = (type: ToastType) => {
    switch (type) {
      case "success":
        return {
          backgroundColor: "#10B981",
          iconName: "checkmark-circle" as const,
        };
      case "error":
        return {
          backgroundColor: "#EF4444",
          iconName: "close-circle" as const,
        };
      case "warning":
        return {
          backgroundColor: "#F59E0B",
          iconName: "warning" as const,
        };
      case "info":
      default:
        return {
          backgroundColor: "#3B82F6",
          iconName: "information-circle" as const,
        };
    }
  };

  const toastStyle = getToastStyle(toast.type);

  return (
    <Animated.View style={[animatedStyle, styles.container]}>
      <View
        style={[styles.toast, { backgroundColor: toastStyle.backgroundColor }]}
      >
        <View style={styles.content}>
          <Ionicons
            name={toastStyle.iconName}
            size={24}
            color="white"
            style={styles.icon}
          />
          <View style={styles.textContainer}>
            {toast.title && (
              <Text style={styles.title} numberOfLines={1}>
                {toast.title}
              </Text>
            )}
            <Text style={styles.message} numberOfLines={3}>
              {toast.message}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          {toast.action && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                toast.action?.onPress();
                hideToast();
              }}
            >
              <Text style={styles.actionText}>{toast.action.label}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={hideToast}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={20} color="white" />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  toast: {
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  icon: {
    marginRight: 12,
    marginTop: 1,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  message: {
    color: "white",
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.95,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
  },
  actionButton: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 8,
  },
  actionText: {
    color: "white",
    fontSize: 14,
    fontWeight: "500",
  },
  closeButton: {
    padding: 4,
  },
});
