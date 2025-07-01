import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  User as FirebaseUser,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from "firebase/auth";
// Import the Firebase auth instance directly
import { auth } from "../config/firebase";
import { GoogleAuthService } from "../services/googleAuthService";

// Backend API base URL - replace with your actual backend URL
const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

interface User {
  id: number;
  firebaseUid: string;
  email: string;
  name: string;
  themePreference: string;
  notificationsEnabled: boolean;
  verified: boolean;
  preferences?: object;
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
                  const backendUser = await syncUserWithBackend(user);
                  setUser(backendUser);
                } catch (error) {
                  console.warn(
                    "Backend sync failed, using Firebase user data only:",
                    error
                  );

                  // Create a fallback user object from Firebase data when backend is unavailable
                  const idToken = await user.getIdToken();
                  const fallbackUser: User = {
                    id: 0, // Will be set when backend sync succeeds later
                    firebaseUid: user.uid,
                    email: user.email || "",
                    name: user.displayName || "User",
                    themePreference: "light",
                    notificationsEnabled: true,
                    verified: user.emailVerified,
                    preferences: {},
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
    const idToken = await firebaseUser.getIdToken();
    const response = await fetch(`${BACKEND_URL}/api/auth/sync-user`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        displayName: displayName || firebaseUser.displayName || "Anonymous",
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("Sync failed response:", errorBody);
      throw new Error(
        `Failed to sync user with backend: ${response.status} ${errorBody}`
      );
    }

    const responseData = await response.json();
    const syncedUser = responseData.user; // Extract user from the response

    // Add the idToken to the user data for API calls
    const userWithToken = {
      ...syncedUser,
      idToken,
    };

    setUser(syncedUser); // Don't store token in state for security
    try {
      await AsyncStorage.setItem("user", JSON.stringify(userWithToken)); // Store token for API calls
    } catch (storageError) {
      console.warn("Failed to save user to AsyncStorage:", storageError);
      // Continue without saving to storage
    }
    return syncedUser;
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
      throw error;
    }
  };

  const signInWithGoogle = async () => {
    try {
      console.log("Attempting to sign in with Google...");
      const userCredential = await GoogleAuthService.signIn();
      console.log("Google sign-in successful");
      setFirebaseUser(userCredential.user);

      // The auth state listener will handle syncing with backend
      // No need to call syncUserWithBackend here as it will be called automatically
    } catch (error) {
      console.error("Google sign-in error:", error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      console.log("Signing out...");

      // Sign out from Google if user was signed in with Google
      await GoogleAuthService.signOut();

      // Sign out from Firebase
      await firebaseSignOut(auth);
      setFirebaseUser(null);
      setUser(null);
      try {
        await AsyncStorage.removeItem("user");
      } catch (storageError) {
        console.warn("Failed to remove user from AsyncStorage:", storageError);
        // Continue without removing from storage
      }
      console.log("Sign out successful");
    } catch (error) {
      console.error("Sign out error:", error);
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
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
