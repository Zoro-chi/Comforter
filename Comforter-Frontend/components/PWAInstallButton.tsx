import React, { useState, useEffect } from "react";
import { TouchableOpacity, View, Platform } from "react-native";
import { ThemedText } from "./ThemedText";
import { ThemedView } from "./ThemedView";
import { MaterialIcons } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";

interface PWAInstallButtonProps {
  variant?: "button" | "banner" | "floating";
  style?: any;
  onInstall?: () => void;
  onDismiss?: () => void;
}

/**
 * PWA Install Button Component
 * Shows install prompt for users on supported browsers
 * Integrates with the service worker PWA functionality
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "button",
  style,
  onInstall,
  onDismiss,
}) => {
  const { colors } = useTheme();
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web") return;

    // Check if app is already installed
    const checkIfInstalled = () => {
      if (window.matchMedia("(display-mode: standalone)").matches) {
        setIsInstalled(true);
        return;
      }

      // Check if PWA install prompt is available
      const hasInstallPrompt = (window as any).showPWAInstallPrompt;
      setShowInstallPrompt(!!hasInstallPrompt && !isInstalled);
    };

    checkIfInstalled();

    // Listen for install events
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowInstallPrompt(false);
    };

    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [isInstalled]);

  const handleInstallClick = () => {
    if (Platform.OS !== "web") return;

    const installPrompt = (window as any).showPWAInstallPrompt;
    if (installPrompt) {
      installPrompt();
      onInstall?.();
    }
  };

  const handleDismiss = () => {
    setShowInstallPrompt(false);
    onDismiss?.();
  };

  // Don't show on native or if already installed
  if (Platform.OS !== "web" || isInstalled || !showInstallPrompt) {
    return null;
  }

  if (variant === "banner") {
    return (
      <ThemedView
        style={[
          {
            backgroundColor: colors.primary,
            padding: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          },
          style,
        ]}
      >
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
          <MaterialIcons name="get-app" size={24} color={colors.background} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <ThemedText style={{ color: colors.background, fontWeight: "600" }}>
              Install Comforter App
            </ThemedText>
            <ThemedText
              style={{ color: colors.background, fontSize: 12, opacity: 0.9 }}
            >
              Access your devotionals offline and get a native app experience
            </ThemedText>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            onPress={handleInstallClick}
            style={{
              backgroundColor: colors.background,
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 20,
              marginRight: 8,
            }}
          >
            <ThemedText style={{ color: colors.primary, fontWeight: "600" }}>
              Install
            </ThemedText>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDismiss} style={{ padding: 8 }}>
            <MaterialIcons name="close" size={20} color={colors.background} />
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  if (variant === "floating") {
    return (
      <TouchableOpacity
        onPress={handleInstallClick}
        style={[
          {
            position: "absolute",
            bottom: 20,
            right: 20,
            backgroundColor: colors.primary,
            width: 60,
            height: 60,
            borderRadius: 30,
            justifyContent: "center",
            alignItems: "center",
            elevation: 8,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.25,
            shadowRadius: 4,
            zIndex: 1000,
          },
          style,
        ]}
      >
        <MaterialIcons name="get-app" size={28} color={colors.background} />
      </TouchableOpacity>
    );
  }

  // Default button variant
  return (
    <TouchableOpacity
      onPress={handleInstallClick}
      style={[
        {
          backgroundColor: colors.primary,
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <MaterialIcons name="get-app" size={20} color={colors.background} />
      <ThemedText
        style={{
          color: colors.background,
          fontWeight: "600",
          marginLeft: 8,
        }}
      >
        Install App
      </ThemedText>
    </TouchableOpacity>
  );
};

export default PWAInstallButton;
