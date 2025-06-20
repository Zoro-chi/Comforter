import React, { useState } from "react";
import { SplashScreen } from "@/components/SplashScreen";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

export default function Index() {
  const [showSplash, setShowSplash] = useState(true);
  const { user, isLoading } = useAuth();

  const handleSplashFinish = () => {
    setShowSplash(false);

    // Check if user is authenticated
    if (user) {
      // User is signed in, navigate to main app
      router.replace("/(tabs)" as any);
    } else {
      // User is not signed in, navigate to auth screen
      router.replace("/auth");
    }
  };

  // Show splash screen while auth is loading or splash is active
  if (showSplash || isLoading) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  // This shouldn't render as we navigate away, but just in case
  return null;
}
