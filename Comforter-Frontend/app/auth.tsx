import React, { useState } from "react";
import AuthScreen from "@/components/AuthScreen";
import OnboardingOrchestrator from "@/components/onboarding/OnboardingOrchestrator";
import { router } from "expo-router";

export default function Auth() {
  // Toggle between new onboarding flow and old auth screen for testing
  const [useNewOnboarding, setUseNewOnboarding] = useState(true); // Use OnboardingOrchestrator by default

  const handleAuthSuccess = () => {
    router.replace("/(tabs)");
  };

  const handleOnboardingComplete = () => {
    // Onboarding completed, navigate to main app
    router.replace("/(tabs)");
  };

  // For now, we can toggle between flows for testing
  if (useNewOnboarding) {
    return <OnboardingOrchestrator onComplete={handleOnboardingComplete} />;
  }

  // Fallback to old auth screen
  return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
}
