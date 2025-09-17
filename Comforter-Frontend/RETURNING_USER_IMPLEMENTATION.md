# Returning User Implementation Summary

## Overview

This document summarizes the implementation of returning user detection in the Comforter app, which allows users who have previously completed onboarding to skip the onboarding flow and go directly to the main app interface.

## Key Components Modified

### 1. `utils/onboardingUtils.ts` (NEW)

**Purpose**: Centralized utility functions for onboarding status checks
**Key Functions**:

- `hasCompletedOnboarding(user)`: Checks if user has `onboardingCompleted: true` in their preferences
- `isReturningUser(user)`: Checks if user is authenticated (not anonymous) AND has completed onboarding
- `needsOnboarding(user)`: Determines if a user needs to go through onboarding

### 2. `app/index.tsx` (MODIFIED)

**Purpose**: Main app entry point - decides initial navigation route
**Changes**:

- Added `isReturningUser()` check before routing decisions
- Returning users go directly to `/(tabs)` (main app)
- New users or incomplete onboarding users go to `/auth`
- Added detailed logging for debugging

### 3. `app/auth.tsx` (MODIFIED)

**Purpose**: Authentication screen entry point
**Changes**:

- Added `isReturningUser()` check in `handleAuthSuccess`
- Returning users bypass onboarding flow after authentication
- Added logging for auth flow debugging

### 4. `components/onboarding/OnboardingOrchestrator.tsx` (MODIFIED)

**Purpose**: Main onboarding flow orchestrator
**Changes**:

- Added `hasCheckedReturningUser` state to prevent multiple checks
- Added useEffect to detect returning users early and call `onComplete()` immediately
- Added loading state while checking user authentication status
- Waits for `user.needsBackendSync` to be false before making onboarding decisions

### 5. `contexts/OnboardingContext.tsx` (MODIFIED)

**Purpose**: Manages onboarding step flow and data
**Changes**:

- **Modified STEP_ORDER**: Auth Method now comes before Personal Info
- New order: `["welcome", "authMethod", "personalInfo", "spiritualPreferences", "complete"]`
- This allows returning users to sign in immediately without filling personal info first

### 6. `contexts/AuthContext.tsx` (MODIFIED)

**Purpose**: Main authentication context
**Changes**:

- Exported `User` interface for use in utility functions
- Existing backend sync functionality already loads user preferences containing `onboardingCompleted` flag

## Data Flow

### New User Flow

1. User opens app → `index.tsx`
2. No user or `needsOnboarding(user)` = true → Navigate to `/auth`
3. User goes through `OnboardingOrchestrator`:
   - Welcome screen
   - **Auth Method screen** (choose sign up)
   - Personal Info screen
   - Spiritual Preferences screen
4. After completion, `onboardingCompleted: true` is saved to backend
5. User is navigated to main app `/(tabs)`

### Returning User Flow (App Restart)

1. User opens app → `index.tsx`
2. `isReturningUser(user)` = true → Navigate directly to `/(tabs)`

### Returning User Flow (Sign-In During Onboarding)

1. User opens app → goes to onboarding
2. Welcome screen → **Auth Method screen (NEW: comes first)**
3. **User chooses "Sign In"** → Successfully authenticates
4. `OnboardingOrchestrator` detects returning user → calls `onComplete()` immediately
5. User is navigated to main app `/(tabs)` (skips Personal Info and Spiritual Preferences)

## Backend Integration

### User Preferences Structure

When onboarding is completed, the following is saved to the user's backend preferences:

```json
{
  "preferences": {
    "userProfile": { ... },
    "spiritualPreferences": { ... },
    "onboardingCompleted": true,
    "onboardingCompletedAt": "2025-01-01T12:00:00.000Z",
    ...
  }
}
```

### Detection Logic

The system checks `user.preferences.onboardingCompleted === true` to determine if a user has completed onboarding.

## Error Handling & Edge Cases

### Network Issues

- If backend sync fails, user falls back to onboarding flow
- Graceful degradation ensures app remains functional

### Anonymous Users

- Anonymous users can complete onboarding locally
- When they upgrade to authenticated users, their data is migrated
- Anonymous users are not considered "returning users"

### Timing Issues

- `OnboardingOrchestrator` waits for `!user.needsBackendSync` before making decisions
- This ensures backend preferences are loaded before checking onboarding status

## Testing Scenarios

### Test Case 1: New User

1. Open app with no authentication
2. Should navigate to `/auth` → `OnboardingOrchestrator`
3. Complete onboarding flow
4. Should navigate to main app

### Test Case 2: Returning User (App Restart)

1. User who has previously completed onboarding opens app
2. Should navigate directly to main app `/(tabs)`
3. Should NOT see onboarding screens

### Test Case 3: Returning User (Sign In)

1. User signs in with email/password or Google
2. After authentication, should bypass onboarding
3. Should navigate directly to main app

### Test Case 4: Partial Onboarding

1. User who started but didn't complete onboarding
2. Should continue with onboarding flow
3. Should NOT be considered a returning user

## Logging & Debugging

### Console Logs Added

- `"Returning user detected, redirecting to main app"`
- `"Authenticated user needs onboarding, redirecting to auth"`
- `"OnboardingOrchestrator: Returning user detected, skipping onboarding"`
- Detailed user state logging in utility functions

### Debug Information

Each utility function logs:

- User ID and email
- Preference existence
- Onboarding completion status
- Final decision rationale

## Future Enhancements

1. **Analytics**: Track returning user rates and onboarding completion
2. **A/B Testing**: Test different onboarding flows for new vs returning users
3. **Progressive Onboarding**: Allow returning users to update preferences easily
4. **Onboarding Version**: Handle cases where onboarding flow changes
5. **Offline Support**: Handle onboarding status when offline

## Configuration

No additional configuration required. The feature uses existing:

- Backend user preferences structure
- Authentication flow
- Navigation system
- User data sync service

## Notes

- Preferences are only checked for authenticated users
- Anonymous users always go through onboarding flow
- The system is backwards compatible - existing users without the flag will go through onboarding once
- All existing authentication methods (email, Google, anonymous) are supported
