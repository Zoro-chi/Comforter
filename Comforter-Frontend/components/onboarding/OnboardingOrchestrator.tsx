import React, { useEffect, useState } from "react";
import { View, StyleSheet, StatusBar, Alert } from "react-native";
import { useTheme } from "@/contexts/ThemeContext";
import {
  useOnboarding,
  OnboardingProvider,
  OnboardingData,
} from "@/contexts/OnboardingContext";
import { userService } from "@/services/userService";
import { useAuth } from "@/contexts/AuthContext";
import WelcomeIntroScreen from "./WelcomeIntroScreen";
import PersonalInfoScreen from "./PersonalInfoScreen";
import AuthMethodScreen from "./AuthMethodScreen";
import SpiritualPreferencesScreen from "./SpiritualPreferencesScreen";
import SavingPreferencesModal from "./SavingPreferencesModal";

interface OnboardingOrchestratorProps {
  onComplete: () => void;
}

// The main orchestrator component (wrapped by provider)
function OnboardingOrchestratorContent({
  onComplete,
}: OnboardingOrchestratorProps) {
  const { isDark, colors } = useTheme();
  const { user, firebaseUser } = useAuth();
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);
  const {
    currentStep,
    nextStep,
    previousStep,
    setAnonymousMode,
    onboardingData,
    completeOnboarding,
  } = useOnboarding(); // Function to save onboarding preferences to backend
  const saveOnboardingPreferences = async (data: OnboardingData) => {
    // Check if user is authenticated (either full user object or firebaseUser)
    if (!user && !firebaseUser) {
      console.log("No user authenticated, skipping preference save");
      return;
    }

    try {
      setIsSavingPreferences(true);

      console.log("Saving onboarding preferences:", data);
      await userService.saveOnboardingData({
        userProfile: data.userProfile,
        spiritualPreferences: data.spiritualPreferences,
        isAnonymous: data.isAnonymous,
        authMethod: data.authMethod,
      });

      console.log("Onboarding preferences saved successfully");
    } catch (error) {
      console.error("Failed to save onboarding preferences:", error);

      // Show user-friendly error message
      Alert.alert(
        "Save Error",
        "We couldn't save your preferences right now, but don't worry - you can update them later in your profile settings.",
        [{ text: "OK" }]
      );
    } finally {
      setIsSavingPreferences(false);
    }
  };

  // Handle completion of onboarding when step becomes "complete"
  useEffect(() => {
    if (currentStep === "complete" && !isSavingPreferences) {
      console.log("Onboarding complete with data:", onboardingData);

      // Save preferences to backend if user is authenticated (not anonymous)
      const isUserAuthenticated =
        (user || firebaseUser) && !onboardingData.isAnonymous;

      if (isUserAuthenticated) {
        console.log("User is authenticated, saving preferences to backend");
        saveOnboardingPreferences(onboardingData).finally(() => {
          onComplete();
        });
      } else {
        // For anonymous users or when no user is authenticated, just complete
        console.log(
          "Anonymous user or no authentication - completing without backend save",
          {
            hasUser: !!user,
            hasFirebaseUser: !!firebaseUser,
            isAnonymous: onboardingData.isAnonymous,
          }
        );
        onComplete();
      }
    }
  }, [
    currentStep,
    onboardingData,
    onComplete,
    user,
    firebaseUser,
    isSavingPreferences,
  ]);

  // Handle beginning the journey (everyone goes through personal info first)
  const handleBeginJourney = () => {
    setAnonymousMode(false); // Default to registered user, can change in AuthMethod
    nextStep(); // Go to personal info collection
  };

  // Render the appropriate step component
  const renderCurrentStep = () => {
    switch (currentStep) {
      case "welcome":
        return <WelcomeIntroScreen onBeginJourney={handleBeginJourney} />;

      case "personalInfo":
        return <PersonalInfoScreen onNext={nextStep} onBack={previousStep} />;

      case "spiritualPreferences":
        return (
          <SpiritualPreferencesScreen onNext={nextStep} onBack={previousStep} />
        );

      case "authMethod":
        return (
          <AuthMethodScreen
            onNext={nextStep}
            onBack={previousStep}
            onAuthSuccess={completeOnboarding}
          />
        );

      case "complete":
        // Completion is handled by useEffect
        return null;

      default:
        return <WelcomeIntroScreen onBeginJourney={handleBeginJourney} />;
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />
      {renderCurrentStep()}

      <SavingPreferencesModal visible={isSavingPreferences} />
    </View>
  );
}

// Main component with provider wrapper
export default function OnboardingOrchestrator({
  onComplete,
}: OnboardingOrchestratorProps) {
  return (
    <OnboardingProvider>
      <OnboardingOrchestratorContent onComplete={onComplete} />
    </OnboardingProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    // backgroundColor applied dynamically in component
  },
});
