import React from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { router } from "expo-router";

export default function Auth() {
  const handleAuthSuccess = () => {
    router.replace("/(tabs)");
  };

  return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
}
