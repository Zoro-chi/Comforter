import {
  GoogleSignin,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "../config/firebase";

export class GoogleAuthService {
  static isConfigured = false;

  static configure() {
    if (this.isConfigured) return;

    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, // From Firebase Console
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, // From Firebase Console
      offlineAccess: true,
      hostedDomain: "", // Optional: restrict to specific domain
      forceCodeForRefreshToken: true,
    });

    this.isConfigured = true;
    console.log("Google Sign-In configured");
  }

  static async signIn() {
    try {
      // Ensure Google Sign-In is configured
      this.configure();

      // Check if device supports Google Play Services
      await GoogleSignin.hasPlayServices();

      // Get user info from Google
      const userInfo = await GoogleSignin.signIn();

      console.log("Google Sign-In successful:", userInfo.data?.user?.email);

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

      console.log("Firebase sign-in with Google successful");
      return firebaseUserCredential;
    } catch (error: any) {
      console.error("Google Sign-In error:", error);

      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        throw new Error("Google sign-in was cancelled");
      } else if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error("Google sign-in is already in progress");
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error("Google Play Services not available");
      } else {
        throw new Error(`Google sign-in failed: ${error.message}`);
      }
    }
  }

  static async signOut() {
    try {
      await GoogleSignin.signOut();
      console.log("Google sign-out successful");
    } catch (error) {
      console.error("Google sign-out error:", error);
    }
  }

  static async getCurrentUser() {
    try {
      const currentUser = await GoogleSignin.getCurrentUser();
      return currentUser;
    } catch (error) {
      console.log("No current Google user");
      return null;
    }
  }

  static async isSignedIn(): Promise<boolean> {
    try {
      const isSignedIn = await GoogleSignin.hasPreviousSignIn();
      return isSignedIn;
    } catch (error) {
      console.error("Error checking Google sign-in status:", error);
      return false;
    }
  }
}
