import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
} from "firebase/auth";
import React, { createContext, useContext, useEffect, useState } from "react";
import uuid from "react-native-uuid";
import { auth } from "../config/firebase";
import {
  clearAnonymousData,
  loadAnonymousPreferences,
  loadAnonymousUserId,
  migrateToFirebaseAnonymous,
  saveAnonymousPreferences,
  saveAnonymousUserId,
} from "../services/anonymousService";
import { GoogleAuthService } from "../services/googleAuthService";
import { userDataSyncService } from "../services/userDataSyncService";

// Backend API base URL - replace with your actual backend URL
const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

interface User {
  id: number | string;
  firebaseUid: string;
  email: string;
  name?: string;
  anonUserId?: string;
  themePreference: string;
  notificationsEnabled: boolean;
  verified: boolean;
  preferences?: object;
  needsBackendSync?: boolean;
}

interface AuthContextType {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  syncUserWithBackend: (
    firebaseUser: FirebaseUser,
    displayName?: string
  ) => Promise<User>;
  signInAnonymously: () => Promise<void>;
  updateAnonymousPreferences: (preferences: any) => Promise<void>;
  ensureUserSynced: () => Promise<User>;
  saveComprehensiveUserData: (data: {
    userProfile?: any;
    spiritualPreferences?: any;
    userPreferences?: any;
  }) => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [pendingDisplayName, setPendingDisplayName] = useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const setupAuthListener = async () => {
      try {
        console.log("Setting up auth state listener...");

        unsubscribe = onAuthStateChanged(
          auth,
          async (user: FirebaseUser | null) => {
            console.log(
              "Auth state changed:",
              user?.uid ? "User logged in" : "User logged out"
            );

            try {
              if (user) {
                setFirebaseUser(user);

                // Try to sync with backend, but continue with Firebase user if it fails
                try {
                  // Use pending display name if available, then clear it
                  const displayName = pendingDisplayName || undefined;
                  if (pendingDisplayName) {
                    setPendingDisplayName(null);
                  }

                  const backendUser = await syncUserWithBackend(
                    user,
                    displayName
                  );
                  setUser(backendUser);
                } catch (error) {
                  console.warn(
                    "Backend sync failed, using Firebase user data only:",
                    error
                  );

                  // Create a fallback user object from Firebase data when backend is unavailable
                  const idToken = await user.getIdToken();
                  const fallbackUser: User = {
                    id: 0,
                    firebaseUid: user.uid,
                    email: user.email || "",
                    name: user.displayName || "",
                    themePreference: "light",
                    notificationsEnabled: true,
                    verified: user.emailVerified,
                    preferences: {},
                    needsBackendSync: true,
                  };

                  const fallbackUserWithToken = {
                    ...fallbackUser,
                    idToken,
                  };

                  setUser(fallbackUser);
                  try {
                    await AsyncStorage.setItem(
                      "user",
                      JSON.stringify(fallbackUserWithToken)
                    );
                  } catch (storageError) {
                    console.warn(
                      "Failed to save user to AsyncStorage:",
                      storageError
                    );
                    // Continue without saving to storage
                  }
                }
              } else {
                setFirebaseUser(null);
                setUser(null);
                try {
                  await AsyncStorage.removeItem("user");
                } catch (storageError) {
                  console.warn(
                    "Failed to remove user from AsyncStorage:",
                    storageError
                  );
                  // Continue without removing from storage
                }
                // Try to restore anonymous user
                const anonId = await loadAnonymousUserId();
                console.log(
                  "AuthContext: loaded anonymous user ID on restore:",
                  anonId
                );
                const anonPrefs = await loadAnonymousPreferences();
                console.log(
                  "AuthContext: loaded anonymous preferences on restore:",
                  anonPrefs
                );
                if (anonId && anonPrefs) {
                  const anonUser = {
                    id: uuid.v4() as string,
                    anonUserId: anonId,
                    firebaseUid: "",
                    email: "",
                    // name property removed; use preferences.userProfile.name instead
                    themePreference: anonPrefs.themePreference || "light",
                    notificationsEnabled:
                      anonPrefs.notificationsEnabled ?? true,
                    verified: false,
                    preferences: anonPrefs,
                  };
                  setUser(anonUser);
                  console.log("Restored anonymous user:", anonUser);
                }
              }
            } catch (error) {
              console.error("Error during auth state change:", error);
              // Ensure we sign out the user in case of an error
              setFirebaseUser(null);
              setUser(null);
            } finally {
              setIsLoading(false);
            }
          },
          (error) => {
            console.error("Auth state change error:", error);
            setIsLoading(false);
          }
        );
      } catch (error) {
        console.error("Error setting up auth listener:", error);
        setIsLoading(false);
      }
    };

    setupAuthListener();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  // Log user and preferences on load
  useEffect(() => {
    if (user) {
      console.log("Current user:", user);
      if (user.preferences) {
        console.log("User preferences:", user.preferences);
      }
    }
  }, [user]);

  const fetchUserProfile = async (idToken: string): Promise<User> => {
    const response = await fetch(`${BACKEND_URL}/api/auth/profile`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch user profile");
    }
    return response.json();
  };

  const syncUserWithBackend = async (
    firebaseUser: FirebaseUser,
    displayName?: string
  ): Promise<User> => {
    console.log("AuthContext: Starting comprehensive user sync with backend");

    try {
      // Initialize the comprehensive sync service
      await userDataSyncService.initialize();

      // Load user profile to get nickname for anonymous users
      const userProfile = await userDataSyncService.loadUserProfile();

      // If this was an anonymous user being upgraded, migrate their data
      if (firebaseUser.uid && user?.anonUserId) {
        console.log(
          "AuthContext: Migrating anonymous user data to authenticated user"
        );
        await userDataSyncService.migrateAnonymousUserData(firebaseUser.uid);
      }

      // Determine the best display name to use
      const bestDisplayName =
        displayName ||
        userProfile.nickname ||
        firebaseUser.displayName ||
        userProfile.name ||
        "User";

      // Perform traditional backend sync for user account creation
      const idToken = await firebaseUser.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/auth/sync-user`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          displayName: bestDisplayName,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error("Backend user sync failed response:", errorBody);
        throw new Error(
          `Failed to sync user with backend: ${response.status} ${errorBody}`
        );
      }

      const responseData = await response.json();
      const syncedUser = responseData.user;

      // Load comprehensive user data from local storage
      const comprehensiveData = await userDataSyncService.loadAllLocalData();

      // Merge backend user data with comprehensive local data
      const enhancedUser = {
        ...syncedUser,
        preferences: {
          ...syncedUser.preferences,
          userProfile: comprehensiveData.profile,
          spiritualPreferences: comprehensiveData.spiritualPreferences,
          userPreferences: comprehensiveData.userPreferences,
        },
      };

      // For anonymous users, only sync if they have meaningful preferences data
      // This prevents syncing empty preferences before onboarding is completed
      const hasPreferencesData =
        (comprehensiveData.spiritualPreferences &&
          Object.keys(comprehensiveData.spiritualPreferences).length > 0) ||
        (comprehensiveData.userPreferences &&
          Object.keys(comprehensiveData.userPreferences).length > 0);

      if (!firebaseUser.isAnonymous || hasPreferencesData) {
        console.log("AuthContext: Syncing comprehensive user data to backend");
        await userDataSyncService.syncWithBackend();
      } else {
        console.log(
          "AuthContext: Skipping preferences sync for new anonymous user (no onboarding data yet)"
        );
      }

      // Add the idToken to the user data for API calls
      const userWithToken = {
        ...enhancedUser,
        idToken,
      };

      setUser(enhancedUser);
      try {
        await AsyncStorage.setItem("user", JSON.stringify(userWithToken));
      } catch (storageError) {
        console.warn("Failed to save user to AsyncStorage:", storageError);
      }

      console.log(
        "AuthContext: Comprehensive user sync completed successfully"
      );
      return enhancedUser;
    } catch (error) {
      console.error("AuthContext: Comprehensive user sync failed:", error);
      throw error;
    }
  };

  // Ensure user is synced with backend before API operations
  const ensureUserSynced = async (): Promise<User> => {
    if (!firebaseUser) {
      throw new Error("No Firebase user found");
    }

    // If user exists and doesn't need sync, return it
    if (user && !user.needsBackendSync && user.id !== 0) {
      return user;
    }

    console.log("User needs backend sync, attempting to sync...");

    try {
      const syncedUser = await syncUserWithBackend(firebaseUser);
      console.log("Successfully synced user with backend:", syncedUser.id);
      return syncedUser;
    } catch (error) {
      console.error("Failed to sync user with backend:", error);
      throw new Error(`Cannot save preferences: User sync failed. ${error}`);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      console.log("Attempting to sign in...");
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      console.log("Sign in successful");
      setFirebaseUser(userCredential.user);

      // The auth state listener will handle syncing with backend
      // No need to call syncUserWithBackend here as it will be called automatically
    } catch (error) {
      console.error("Sign in error:", error);
      throw error;
    }
  };

  const signUp = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    try {
      console.log("Attempting to sign up...");

      // Store the display name to be used when auth state changes
      if (displayName) {
        setPendingDisplayName(displayName);
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      console.log("Sign up successful");
      setFirebaseUser(userCredential.user);

      // The auth state listener will handle syncing with backend
      // No need to call syncUserWithBackend here as it will be called automatically
    } catch (error) {
      console.error("Sign up error:", error);
      // Clear pending display name on error
      setPendingDisplayName(null);
      throw error;
    }
  };

  const signInWithGoogle = async () => {
    try {
      console.log("Attempting to sign in with Google...");
      const userCredential = await GoogleAuthService.signIn();
      console.log("Google sign-in successful");
      setFirebaseUser(userCredential!.user);

      // The auth state listener will handle syncing with backend
      // No need to call syncUserWithBackend here as it will be called automatically
    } catch (error) {
      console.error("Google sign-in error:", error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      console.log(
        "AuthContext: Signing out with comprehensive data cleanup..."
      );

      // Sign out from Google if user was signed in with Google
      await GoogleAuthService.signOut();

      // Sign out from Firebase
      await firebaseSignOut(auth);
      setFirebaseUser(null);
      setUser(null);

      try {
        // Clear user data from AsyncStorage
        await AsyncStorage.removeItem("user");

        // Clear anonymous data
        await clearAnonymousData();

        // Clear all comprehensive user data
        await userDataSyncService.clearAllUserData();
      } catch (storageError) {
        console.warn(
          "Failed to remove user from AsyncStorage or clear user data:",
          storageError
        );
        // Continue without removing from storage
      }
      console.log(
        "AuthContext: Sign out successful with comprehensive cleanup"
      );
    } catch (error) {
      console.error("AuthContext: Sign out error:", error);
      throw error;
    }
  };

  // Anonymous sign-in with comprehensive data sync
  const signInAnonymously = async () => {
    try {
      console.log(
        "AuthContext: Starting anonymous sign-in with comprehensive sync..."
      );

      // Initialize comprehensive sync service for anonymous user
      await userDataSyncService.initialize();

      // First, try to sign in anonymously with Firebase
      const userCredential = await GoogleAuthService.signInAnonymously();
      console.log(
        "Firebase anonymous sign-in successful:",
        userCredential.user.uid
      );

      // Set the Firebase user (the auth state listener will handle the rest)
      setFirebaseUser(userCredential.user);

      // Load any existing anonymous preferences from local storage as backup
      const anonPrefs = await loadAnonymousPreferences();
      let anonId = await loadAnonymousUserId();

      // If no local anonymous ID exists, create one and save it
      if (!anonId) {
        anonId = userCredential.user.uid; // Use Firebase anonymous UID
        await saveAnonymousUserId(anonId);
      } else {
        // Migrate existing local anonymous ID to Firebase UID
        await migrateToFirebaseAnonymous(userCredential.user.uid);
      }

      // Save comprehensive user profile for anonymous user
      await userDataSyncService.saveUserProfile({
        firebaseUid: userCredential.user.uid,
        isAnonymous: true,
        authMethod: "anonymous",
      });

      console.log(
        "Anonymous sign-in completed with Firebase UID:",
        userCredential.user.uid
      );
    } catch (error) {
      console.error(
        "Firebase anonymous sign-in failed, falling back to local anonymous user:",
        error
      );

      // Fallback to local anonymous user if Firebase fails
      let anonId = await loadAnonymousUserId();
      if (!anonId) {
        anonId = uuid.v4() as string;
        await saveAnonymousUserId(anonId);
      }

      // Initialize comprehensive sync for local anonymous user
      await userDataSyncService.initialize();

      // Save comprehensive profile for local anonymous user
      await userDataSyncService.saveUserProfile({
        firebaseUid: "",
        isAnonymous: true,
        authMethod: "anonymous",
      });

      const anonPrefs = await loadAnonymousPreferences();
      setUser({
        id: uuid.v4() as string,
        anonUserId: anonId,
        firebaseUid: "",
        email: "",
        themePreference: anonPrefs?.themePreference || "light",
        notificationsEnabled: anonPrefs?.notificationsEnabled ?? true,
        verified: false,
        preferences: anonPrefs || {},
      });
    }
  };

  // Enhanced anonymous preferences update with comprehensive sync
  const updateAnonymousPreferences = async (preferences: any) => {
    console.log(
      "AuthContext: Updating anonymous preferences with comprehensive sync"
    );

    try {
      // Save to old anonymous service for backwards compatibility
      await saveAnonymousPreferences(preferences);

      // Save using comprehensive sync service
      if (preferences.spiritualPreferences) {
        await userDataSyncService.saveSpiritualPreferences(
          preferences.spiritualPreferences
        );
      }

      if (preferences.userPreferences) {
        await userDataSyncService.saveUserPreferences(
          preferences.userPreferences
        );
      }

      // Save any profile updates
      if (preferences.userProfile) {
        await userDataSyncService.saveUserProfile(preferences.userProfile);
      }

      // Update state
      setUser((prev) => (prev ? { ...prev, preferences } : prev));

      console.log("AuthContext: Anonymous preferences updated successfully");
    } catch (error) {
      console.error(
        "AuthContext: Failed to update anonymous preferences:",
        error
      );
      throw error;
    }
  };

  // Save comprehensive user data (for both anonymous and authenticated users)
  const saveComprehensiveUserData = async (data: {
    userProfile?: any;
    spiritualPreferences?: any;
    userPreferences?: any;
  }) => {
    console.log("AuthContext: Saving comprehensive user data");

    try {
      // Save each data type using comprehensive sync service
      if (data.userProfile) {
        await userDataSyncService.saveUserProfile(data.userProfile);
      }

      if (data.spiritualPreferences) {
        await userDataSyncService.saveSpiritualPreferences(
          data.spiritualPreferences
        );
      }

      if (data.userPreferences) {
        await userDataSyncService.saveUserPreferences(data.userPreferences);
      }

      // For anonymous users, also update the old format for backwards compatibility
      if (user?.anonUserId) {
        const combinedPreferences = {
          userProfile: data.userProfile,
          spiritualPreferences: data.spiritualPreferences,
          userPreferences: data.userPreferences,
        };
        await saveAnonymousPreferences(combinedPreferences);
      }

      // Update user state with new data
      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          preferences: {
            ...prev.preferences,
            ...data,
          },
        };
      });

      console.log("AuthContext: Comprehensive user data saved successfully");
    } catch (error) {
      console.error(
        "AuthContext: Failed to save comprehensive user data:",
        error
      );
      throw error;
    }
  };

  const refreshUserProfile = async (): Promise<void> => {
    if (!firebaseUser || !user) {
      console.log("AuthContext: Cannot refresh profile - no user found");
      return;
    }

    try {
      console.log("AuthContext: Refreshing user profile...");

      // Fetch fresh user data from backend
      const token = await firebaseUser.getIdToken();
      const response = await fetch(
        `${
          process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000"
        }/api/users/${user.id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to fetch updated user profile");
      }

      const responseData = await response.json();

      // Update local user state
      const refreshedUser: User = {
        ...user,
        name: responseData.response.data.name,
        email: responseData.response.data.email,
        preferences: responseData.response.data.preferences,
        // Keep other existing properties
      };

      setUser(refreshedUser);

      // Update localStorage
      await AsyncStorage.setItem("user", JSON.stringify(refreshedUser));

      console.log("AuthContext: User profile refreshed successfully");
    } catch (error) {
      console.error("AuthContext: Failed to refresh user profile:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        isLoading,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        syncUserWithBackend,
        signInAnonymously,
        updateAnonymousPreferences,
        ensureUserSynced,
        saveComprehensiveUserData,
        refreshUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
