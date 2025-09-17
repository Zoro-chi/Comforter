import React, { useState } from "react";
import AuthScreen from "@/components/AuthScreen";
import OnboardingOrchestrator from "@/components/onboarding/OnboardingOrchestrator";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { isReturningUser } from "@/utils/onboardingUtils";

export default function Auth() {
  const { user } = useAuth();
  // Toggle between new onboarding flow and old auth screen for testing
  const [useNewOnboarding, setUseNewOnboarding] = useState(true);

  const handleAuthSuccess = () => {
    // After successful auth, check if user has completed onboarding
    if (isReturningUser(user)) {
      // Returning user - go directly to main app
      console.log(
        "Auth: Returning user detected after auth, redirecting to main app"
      );
      router.replace("/(tabs)");
      return;
    }

    // New user or no onboarding data - this shouldn't typically happen
    // since we're using OnboardingOrchestrator, but keep as fallback
    console.log(
      "Auth: New user or incomplete onboarding, redirecting to main app"
    );
    router.replace("/(tabs)");
  };

  const handleOnboardingComplete = () => {
    // Onboarding completed, navigate to main app
    console.log("Auth: Onboarding completed, redirecting to main app");
    router.replace("/(tabs)");
  };

  // For now, we can toggle between flows for testing
  if (useNewOnboarding) {
    return <OnboardingOrchestrator onComplete={handleOnboardingComplete} />;
  }

  // Fallback to old auth screen
  return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
}
