import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
// Import the mock auth functions
import { getFirebaseAuth } from "../config/firebase";

// Backend API base URL - replace with your actual backend URL
const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

// Mock Firebase User interface (matching our mock implementation)
interface FirebaseUser {
  uid: string;
  email: string;
  displayName: string | null;
  getIdToken: () => Promise<string>;
}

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

    try {
      const auth = getFirebaseAuth();
      unsubscribe = auth.onAuthStateChanged(
        async (user: FirebaseUser | null) => {
          try {
            if (user) {
              setFirebaseUser(user);
              // Here you can add logic to fetch user profile from your backend
              // For now, we will just use the firebase user
            } else {
              setFirebaseUser(null);
              setUser(null);
              await AsyncStorage.removeItem("user");
            }
          } catch (error) {
            console.error("Error during auth state change:", error);
            // Ensure we sign out the user in case of an error
            setFirebaseUser(null);
            setUser(null);
          } finally {
            // This is crucial to let the app know that the auth check is complete
            setIsLoading(false);
          }
        }
      );
    } catch (error) {
      console.error("Error initializing auth:", error);
      setIsLoading(false);
    }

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
    try {
      const idToken = await firebaseUser.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/auth/sync`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: firebaseUser.email,
          name: displayName || firebaseUser.displayName || "Anonymous",
          firebase_uid: firebaseUser.uid,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error("Sync failed response:", errorBody);
        throw new Error("Failed to sync user with backend");
      }

      const syncedUser = await response.json();
      setUser(syncedUser);
      await AsyncStorage.setItem("user", JSON.stringify(syncedUser));
      return syncedUser;
    } catch (error) {
      console.warn("Backend sync failed, creating mock user:", error);
      // Create a mock user when backend sync fails
      const mockUser: User = {
        id: Math.floor(Math.random() * 10000),
        firebaseUid: firebaseUser.uid,
        email: firebaseUser.email,
        name: displayName || firebaseUser.displayName || "Anonymous",
        themePreference: "light",
        notificationsEnabled: true,
        verified: false,
        preferences: {},
      };
      setUser(mockUser);
      await AsyncStorage.setItem("user", JSON.stringify(mockUser));
      return mockUser;
    }
  };

  const signIn = async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    const userCredential = await auth.signInWithEmailAndPassword(
      email,
      password
    );
    setFirebaseUser(userCredential.user);
    await syncUserWithBackend(userCredential.user);
  };

  const signUp = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    const auth = getFirebaseAuth();
    const userCredential = await auth.createUserWithEmailAndPassword(
      email,
      password
    );
    setFirebaseUser(userCredential.user);
    await syncUserWithBackend(userCredential.user, displayName);
  };

  const signOut = async () => {
    const auth = getFirebaseAuth();
    await auth.signOut();
    setFirebaseUser(null);
    setUser(null);
    await AsyncStorage.removeItem("user");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        isLoading,
        signIn,
        signUp,
        signOut,
        syncUserWithBackend,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
