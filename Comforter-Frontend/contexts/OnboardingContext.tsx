import React, { createContext, ReactNode, useContext, useState } from "react";

// Types for onboarding data
export interface UserProfile {
  name?: string;
  age?: string;
  gender?: string;
  nickname?: string; // For anonymous users
}

export interface SpiritualPreferences {
  tradition?: string; // Christian, Catholic, Protestant, etc.
  scriptureVersion?: string; // NIV, ESV, KJV, etc.
  communicationStyle?: string; // formal, conversational, gentle, etc.
  contentFocus?: string[]; // practical, theological, devotional, etc.
  interests?: string[]; // scripture, devotionals, prayer, etc.
}

export interface OnboardingData {
  userProfile: UserProfile;
  spiritualPreferences: SpiritualPreferences;
  isAnonymous: boolean;
  authMethod?: "email" | "google" | "facebook" | "instagram" | "anonymous";
}

export type OnboardingStep =
  | "welcome"
  | "personalInfo"
  | "authMethod"
  | "spiritualPreferences"
  | "complete";

interface OnboardingContextType {
  // Current state
  currentStep: OnboardingStep;
  onboardingData: OnboardingData;

  // Navigation
  nextStep: () => void;
  previousStep: () => void;
  goToStep: (step: OnboardingStep) => void;

  // Data management
  updateUserProfile: (profile: Partial<UserProfile>) => void;
  updateSpiritualPreferences: (
    preferences: Partial<SpiritualPreferences>
  ) => void;
  setAuthMethod: (method: OnboardingData["authMethod"]) => void;
  setAnonymousMode: (isAnonymous: boolean) => void;

  // Completion
  completeOnboarding: () => void;

  // Utility
  resetOnboarding: () => void;
  canProceedToNext: () => boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
);

// Step order for navigation - start with authMethod
const STEP_ORDER: OnboardingStep[] = [
  "authMethod",
  "personalInfo",
  "spiritualPreferences",
  "complete",
];

const initialOnboardingData: OnboardingData = {
  userProfile: {},
  spiritualPreferences: {},
  isAnonymous: false,
};

interface OnboardingProviderProps {
  children: ReactNode;
}

export function OnboardingProvider({ children }: OnboardingProviderProps) {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>("authMethod");
  const [onboardingData, setOnboardingData] = useState<OnboardingData>(
    initialOnboardingData
  );

  // Navigation functions
  const nextStep = () => {
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    console.log("OnboardingContext: nextStep called", {
      currentStep,
      currentIndex,
      nextStep:
        currentIndex < STEP_ORDER.length - 1
          ? STEP_ORDER[currentIndex + 1]
          : "none",
    });
    if (currentIndex < STEP_ORDER.length - 1) {
      setCurrentStep(STEP_ORDER[currentIndex + 1]);
    }
  };

  const previousStep = () => {
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(STEP_ORDER[currentIndex - 1]);
    }
  };

  const goToStep = (step: OnboardingStep) => {
    setCurrentStep(step);
  };

  // Data management functions
  const updateUserProfile = (profile: Partial<UserProfile>) => {
    // console.log("OnboardingContext: updateUserProfile called with:", profile);
    setOnboardingData((prev) => {
      const newData = {
        ...prev,
        userProfile: { ...prev.userProfile, ...profile },
      };
      // console.log(
      //   "OnboardingContext: New onboardingData.userProfile:",
      //   newData.userProfile
      // );
      return newData;
    });
  };

  const updateSpiritualPreferences = (
    preferences: Partial<SpiritualPreferences>
  ) => {
    setOnboardingData((prev) => ({
      ...prev,
      spiritualPreferences: { ...prev.spiritualPreferences, ...preferences },
    }));
  };

  const setAuthMethod = (method: OnboardingData["authMethod"]) => {
    setOnboardingData((prev) => ({
      ...prev,
      authMethod: method,
      isAnonymous: method === "anonymous",
    }));
  };

  const setAnonymousMode = (isAnonymous: boolean) => {
    setOnboardingData((prev) => ({
      ...prev,
      isAnonymous,
      authMethod: isAnonymous ? "anonymous" : prev.authMethod,
    }));
  };

  const resetOnboarding = () => {
    setCurrentStep("welcome");
    setOnboardingData(initialOnboardingData);
  };

  const completeOnboarding = () => {
    setCurrentStep("complete");
  };

  // Validation logic for proceeding to next step
  const canProceedToNext = (): boolean => {
    switch (currentStep) {
      case "welcome":
        return true; // Always can proceed from welcome

      case "personalInfo":
        // For anonymous users, we only need a nickname
        if (onboardingData.isAnonymous) {
          return !!onboardingData.userProfile.nickname?.trim();
        }
        // For registered users, we need at least a name
        return !!onboardingData.userProfile.name?.trim();

      case "authMethod":
        return !!onboardingData.authMethod;

      case "spiritualPreferences":
        return true; // Preferences are optional

      default:
        return false;
    }
  };

  const value: OnboardingContextType = {
    // State
    currentStep,
    onboardingData,

    // Navigation
    nextStep,
    previousStep,
    goToStep,

    // Data management
    updateUserProfile,
    updateSpiritualPreferences,
    setAuthMethod,
    setAnonymousMode,

    // Completion
    completeOnboarding,

    // Utility
    resetOnboarding,
    canProceedToNext,
  };

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

// Custom hook to use the onboarding context
export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (context === undefined) {
    throw new Error("useOnboarding must be used within an OnboardingProvider");
  }
  return context;
}

// Helper functions for external use
export const getStepProgress = (step: OnboardingStep): number => {
  const stepIndex = STEP_ORDER.indexOf(step);
  return Math.round(((stepIndex + 1) / STEP_ORDER.length) * 100);
};

export const getStepTitle = (step: OnboardingStep): string => {
  switch (step) {
    case "welcome":
      return "Welcome";
    case "personalInfo":
      return "Getting to Know You";
    case "authMethod":
      return "Choose Your Path";
    case "spiritualPreferences":
      return "Personalizing Your Journey";
    case "complete":
      return "Welcome Home";
    default:
      return "";
  }
};
