import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";

// Firebase configuration
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "demo-api-key",
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "demo-project.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "demo-project",
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "demo-project.appspot.com",
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "1:123456789:web:abcdef",
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-ABCDEF",
};

console.log("Firebase config:", {
  apiKey: firebaseConfig.apiKey?.substring(0, 10) + "...",
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
});

// Initialize Firebase App
const app: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Mock Firebase User interface for development
interface MockFirebaseUser {
  uid: string;
  email: string;
  displayName: string | null;
  getIdToken: () => Promise<string>;
}

// Mock Auth implementation - temporary solution for development
class MockAuth {
  currentUser: MockFirebaseUser | null = null;

  onAuthStateChanged(callback: (user: MockFirebaseUser | null) => void) {
    // Immediately call with null user (not authenticated)
    setTimeout(() => callback(null), 100);
    return () => {}; // Unsubscribe function
  }

  async signInWithEmailAndPassword(email: string, password: string) {
    const mockUser: MockFirebaseUser = {
      uid: "mock-uid-" + Date.now(),
      email,
      displayName: "Mock User",
      getIdToken: async () => "mock-token-" + Date.now(),
    };
    this.currentUser = mockUser;
    return { user: mockUser };
  }

  async createUserWithEmailAndPassword(email: string, password: string) {
    const mockUser: MockFirebaseUser = {
      uid: "mock-uid-" + Date.now(),
      email,
      displayName: "Mock User",
      getIdToken: async () => "mock-token-" + Date.now(),
    };
    this.currentUser = mockUser;
    return { user: mockUser };
  }

  async signOut() {
    this.currentUser = null;
    return Promise.resolve();
  }
}

const mockAuth = new MockAuth();

// Export the mock auth for development
const getFirebaseAuth = () => mockAuth;

export { app, getFirebaseAuth };
