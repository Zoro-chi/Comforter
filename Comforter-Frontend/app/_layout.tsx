import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { useColorScheme } from "@/hooks/useColorScheme";
import { SplashScreen } from "@/components/SplashScreen";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import queryClient from "@/lib/queryClient";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import "react-native-reanimated";
import { Platform } from "react-native";
import { registerServiceWorker, setupPWAInstall } from "@/utils/serviceWorker";
import { HomePageSEO } from "@/components/EnhancedSEO";
import StructuredData from "@/components/StructuredData";

// Inner component that uses theme context
const AppContent: React.FC = () => {
  const { isLoading, colorScheme } = useTheme();

  // Show splash screen while theme is initializing
  if (isLoading) {
    return <SplashScreen onFinish={() => {}} autoFinish={false} />;
  }
  return (
    <NavigationThemeProvider
      value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
    >
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="auth" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="theme-settings" options={{ headerShown: false }} />
        <Stack.Screen name="preferences" options={{ headerShown: false }} />
        <Stack.Screen
          name="personalizedDevotion"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="publicDevotional"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="devotionalComments"
          options={{ headerShown: false }}
        />
        <Stack.Screen name="bookmarks" options={{ headerShown: false }} />
        <Stack.Screen name="prayers" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
    </NavigationThemeProvider>
  );
};

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  // Register service worker for PWA functionality
  useEffect(() => {
    if (Platform.OS === "web") {
      registerServiceWorker({
        onUpdate: (registration) => {
          // console.log(
          //   "🔄 New app version available! Please refresh to update."
          // );
          // You could show a toast notification here
        },
        onSuccess: (registration) => {
          // console.log("✅ App is ready to work offline!");
        },
        onError: (error) => {
          // console.error("❌ Service Worker registration failed:", error);
        },
      });

      // Setup PWA install prompt
      const { showInstallPrompt } = setupPWAInstall();

      // Store the install prompt function globally for use in components
      (window as any).showPWAInstallPrompt = showInstallPrompt;
    }
  }, []);

  if (!loaded) {
    return null;
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            {/* Add SEO meta tags for the entire app */}
            <HomePageSEO />
            <AppContent />
          </ToastProvider>
        </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
