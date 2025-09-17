import { User } from "@/contexts/AuthContext";

/**
 * Utility function to check if a user has completed onboarding
 * @param user - The user object from AuthContext
 * @returns boolean indicating if the user has completed onboarding
 */
export function hasCompletedOnboarding(user: User | null): boolean {
  if (!user) {
    console.log("onboardingUtils: hasCompletedOnboarding - no user");
    return false;
  }

  // Check if user has onboarding completion flag in their preferences
  if (user.preferences && typeof user.preferences === "object") {
    const preferences = user.preferences as any;
    const completed = preferences.onboardingCompleted === true;
    console.log("onboardingUtils: hasCompletedOnboarding -", {
      userId: user.id,
      email: user.email,
      hasPreferences: !!user.preferences,
      preferences: JSON.stringify(preferences, null, 2),
      onboardingCompleted: preferences.onboardingCompleted,
      completed,
    });
    return completed;
  }

  console.log("onboardingUtils: hasCompletedOnboarding - no preferences", {
    userId: user.id,
    email: user.email,
    preferences: user.preferences,
  });
  return false;
}

/**
 * Utility function to check if a user is a returning user (authenticated and has completed onboarding)
 * @param user - The user object from AuthContext
 * @returns boolean indicating if this is a returning user
 */
export function isReturningUser(user: User | null): boolean {
  if (!user) {
    console.log("onboardingUtils: isReturningUser - no user");
    return false;
  }

  // Must be authenticated (not anonymous) and have completed onboarding
  const isNotAnonymous = !user.anonUserId;
  const completedOnboarding = hasCompletedOnboarding(user);
  const returning = isNotAnonymous && completedOnboarding;

  console.log("onboardingUtils: isReturningUser -", {
    userId: user.id,
    email: user.email,
    isNotAnonymous,
    completedOnboarding,
    returning,
  });

  return returning;
}

/**
 * Utility function to check if a user needs to complete onboarding
 * @param user - The user object from AuthContext
 * @returns boolean indicating if the user needs onboarding
 */
export function needsOnboarding(user: User | null): boolean {
  if (!user) {
    return true; // No user means they need to authenticate and onboard
  }

  // Anonymous users might need onboarding depending on their flow
  if (user.anonUserId) {
    return !hasCompletedOnboarding(user);
  }

  // Authenticated users need onboarding if they haven't completed it
  return !hasCompletedOnboarding(user);
}
