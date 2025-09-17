import {
  GoogleSignin,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import {
  GoogleAuthProvider,
  signInAnonymously,
  signInWithCredential,
} from "firebase/auth";
import { Platform } from "react-native";
import { auth } from "../config/firebase";

export class GoogleAuthService {
  static isConfigured = false;

  static configure() {
    if (this.isConfigured) return;

    // Only configure react-native-google-signin on mobile platforms
    if (Platform.OS !== "web") {
      GoogleSignin.configure({
        webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, // From Firebase Console
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, // From Firebase Console
        offlineAccess: true,
        hostedDomain: "", // Optional: restrict to specific domain
        forceCodeForRefreshToken: true,
      });
    }

    this.isConfigured = true;
  }

  static async signIn() {
    try {
      // Ensure Google Sign-In is configured
      this.configure();

      if (Platform.OS === "web") {
        // Use Firebase Auth popup for web
        const provider = new GoogleAuthProvider();
        provider.addScope("email");
        provider.addScope("profile");

        // Dynamically import signInWithPopup for web
        const firebaseAuth = await import("firebase/auth");
        if ("signInWithPopup" in firebaseAuth) {
          const result = await (firebaseAuth as any).signInWithPopup(
            auth,
            provider
          );
          return result;
        } else {
          throw new Error(
            "Google sign-in is not supported on this platform. Please use email/password authentication."
          );
        }
      } else {
        // Use react-native-google-signin for mobile
        // Check if device supports Google Play Services
        await GoogleSignin.hasPlayServices();

        // Get user info from Google
        const userInfo = await GoogleSignin.signIn();

        // Get Google ID token
        const idToken = userInfo.data?.idToken;
        if (!idToken) {
          throw new Error("No ID token received from Google");
        }

        // Create Firebase credential from Google ID token
        const googleCredential = GoogleAuthProvider.credential(idToken);

        // Sign in to Firebase with Google credential
        const firebaseUserCredential = await signInWithCredential(
          auth,
          googleCredential
        );

        return firebaseUserCredential;
      }
    } catch (error: any) {
      console.error("Google Sign-In error:", error);

      if (Platform.OS !== "web") {
        // Handle mobile-specific errors
        if (error.code === statusCodes.SIGN_IN_CANCELLED) {
          throw new Error("Google sign-in was cancelled");
        } else if (error.code === statusCodes.IN_PROGRESS) {
          throw new Error("Google sign-in is already in progress");
        } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          throw new Error("Google Play Services not available");
        }
      }

      // Handle Firebase or general errors
      if (error.code === "auth/popup-closed-by-user") {
        throw new Error("Google sign-in popup was closed");
      } else if (error.code === "auth/popup-blocked") {
        throw new Error("Google sign-in popup was blocked by browser");
      } else {
        throw new Error(`Google sign-in failed: ${error.message}`);
      }
    }
  }

  static async signOut() {
    try {
      if (Platform.OS !== "web") {
        await GoogleSignin.signOut();
      }
      // Sign out from Firebase (works on all platforms)
      await auth.signOut();
    } catch (error) {
      // Silent error handling for production performance
    }
  }

  static async getCurrentUser() {
    try {
      if (Platform.OS === "web") {
        // For web, use Firebase auth current user
        return auth.currentUser;
      } else {
        // For mobile, use react-native-google-signin
        const currentUser = await GoogleSignin.getCurrentUser();
        return currentUser;
      }
    } catch (error) {
      return null;
    }
  }

  static async isSignedIn(): Promise<boolean> {
    try {
      if (Platform.OS === "web") {
        // For web, check Firebase auth state
        return !!auth.currentUser;
      } else {
        // For mobile, use react-native-google-signin
        const isSignedIn = await GoogleSignin.hasPreviousSignIn();
        return isSignedIn;
      }
    } catch (error) {
      return false;
    }
  }

  static async signInAnonymously() {
    try {
      let userCredential;
      if (Platform.OS === "web") {
        // Use dynamic import for web
        const { signInAnonymously } = await import("firebase/auth");
        userCredential = await signInAnonymously(auth);
      } else {
        // Use static import for mobile
        userCredential = await signInAnonymously(auth);
      }
      return userCredential;
    } catch (error) {
      throw new Error(`Anonymous sign-in failed: ${error}`);
    }
  }
}
