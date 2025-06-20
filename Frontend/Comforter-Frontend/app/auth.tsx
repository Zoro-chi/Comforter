import React from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { router } from "expo-router";

export default function Auth() {
  const handleAuthSuccess = () => {
    // Navigate to the main app after successful authentication
    router.replace("/(tabs)" as any);
  };

  return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
}
