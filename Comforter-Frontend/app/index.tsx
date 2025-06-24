import React from "react";
import { Redirect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { SplashScreen } from "@/components/SplashScreen";

function AppEntryPoint() {
  const { isLoading, user } = useAuth();

  if (isLoading) {
    // Show a splash screen while we check for authentication
    return <SplashScreen onFinish={() => {}} />;
  }

  if (user) {
    // If the user is authenticated, redirect to the main app
    return <Redirect href="/(tabs)" />;
  } else {
    // If the user is not authenticated, redirect to the auth screen
    return <Redirect href="/auth" />;
  }
}

export default function Index() {
  // By wrapping the logic in a child component, we ensure that the useAuth hook
  // is only called after the AuthProvider from the layout is available.
  return <AppEntryPoint />;
}
