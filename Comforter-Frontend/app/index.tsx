import React from "react";
import { Redirect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { SplashScreen } from "@/components/SplashScreen";
import { isReturningUser, needsOnboarding } from "@/utils/onboardingUtils";

function AppEntryPoint() {
  const { isLoading, user } = useAuth();

  if (isLoading) {
    // Show a splash screen while we check for authentication
    return <SplashScreen onFinish={() => {}} />;
  }

  if (user) {
    // User is authenticated and has data in localStorage - go directly to main app
    console.log(
      "App index: Authenticated user detected, redirecting to main app",
      {
        userId: user.id,
        email: user.email,
      }
    );
    return <Redirect href="/(tabs)" />;
  } else {
    // If the user is not authenticated, redirect to the auth screen
    console.log("App index: No user detected, redirecting to auth");
    return <Redirect href="/auth" />;
  }
}

export default function Index() {
  // By wrapping the logic in a child component, we ensure that the useAuth hook
  // is only called after the AuthProvider from the layout is available.
  return <AppEntryPoint />;
}
