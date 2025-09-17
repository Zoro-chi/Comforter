import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/hooks/useToast";
import { AntDesign } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ComforterLogo } from "./ComforterLogo";
import { ThemeToggle } from "./ThemeToggle";

interface AuthScreenProps {
  onAuthSuccess: () => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const { colors, isDark } = useTheme();
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Create gradient colors based on theme using Colors.ts
  const gradientColors = isDark
    ? ([
        colors.background,
        colors.primary,
        colors.primary,
        colors.background,
      ] as const)
    : ([
        colors.surface,
        colors.background,
        colors.background,
        colors.surface,
      ] as const);

  const handleSignIn = async () => {
    if (!email || !password) {
      toast.error(
        "Please share your email and password to continue your journey",
        "",
        4000
      );
      return;
    }

    setIsLoading(true);
    try {
      await signIn(email, password);
      onAuthSuccess();
    } catch (error: any) {
      console.error("Sign in error:", error);

      let errorMessage =
        "We couldn't connect you right now. Let's try again with a gentle heart.";

      // Handle specific Firebase auth errors
      if (error.code === "auth/user-not-found") {
        errorMessage =
          "We don't recognize this email. Would you like to begin your journey with us?";
      } else if (error.code === "auth/wrong-password") {
        errorMessage =
          "That password doesn't seem right. Take a moment and try again.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage =
          "Please share a valid email address so we can welcome you properly.";
      } else if (error.code === "auth/user-disabled") {
        errorMessage =
          "This account needs attention. Please reach out to us for support.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage =
          "Let's take a peaceful pause and try again in a few moments.";
      }

      toast.error(errorMessage, "", 5000);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!email || !password || !confirmPassword) {
      toast.error(
        "Please share your email and create a password to begin",
        "",
        4000
      );
      return;
    }

    if (password !== confirmPassword) {
      toast.error(
        "Your passwords don't match. Please make sure both password fields are the same",
        "",
        4000
      );
      return;
    }

    if (password.length < 6) {
      toast.error(
        "Your password should be at least 6 characters for your security",
        "",
        4000
      );
      return;
    }

    setIsLoading(true);
    try {
      await signUp(email, password);
      onAuthSuccess();
    } catch (error: any) {
      console.error("Sign up error:", error);
      let errorMessage =
        "We couldn't create your sanctuary right now. Let's try again together.";

      // Handle specific Firebase auth errors
      if (error.code === "auth/email-already-in-use") {
        errorMessage =
          "This email is already part of our community. Would you like to return to your sanctuary instead?";
      } else if (error.code === "auth/invalid-email") {
        errorMessage =
          "Please share a valid email address so we can welcome you properly.";
      } else if (error.code === "auth/weak-password") {
        errorMessage =
          "Let's choose a stronger password to protect your spiritual journey.";
      }

      toast.error(errorMessage, "", 5000);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      await signInWithGoogle();
      onAuthSuccess();
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      toast.error(
        error.message ||
          "We couldn't connect with Google right now. Please try another way to join us.",
        "",
        5000
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = () => {
    if (isSignUp) {
      handleSignUp();
    } else {
      handleSignIn();
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />

      <LinearGradient
        colors={gradientColors}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.header}>
            {/* Theme Toggle Button (for testing) */}
            <ThemeToggle />

            {/* Comforter Logo */}
            <ComforterLogo size={80} />

            {/* App Title */}
            <Text
              style={[styles.title, { color: isDark ? "#FFFFFF" : "#2A2A2A" }]}
            >
              Comforter
            </Text>
            <Text
              style={[
                styles.subtitle,
                {
                  color: isDark
                    ? "rgba(255, 255, 255, 0.8)"
                    : "rgba(42, 42, 42, 0.7)",
                },
              ]}
            >
              Your spiritual companion awaits
            </Text>
          </View>

          {/* Auth Form */}
          <View style={styles.formContainer}>
            <View
              style={[
                styles.formCard,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 255, 255, 0.1)"
                    : "#FFFFFF",
                },
              ]}
            >
              {/* Email Input */}
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 255, 255, 0.1)"
                      : "#F5F5F5",
                    borderColor: isDark
                      ? "rgba(255, 255, 255, 0.2)"
                      : "#E0E0E0",
                    color: isDark ? "#FFFFFF" : "#2A2A2A",
                  },
                ]}
                placeholder="Email"
                placeholderTextColor={
                  isDark ? "rgba(255, 255, 255, 0.5)" : "#999999"
                }
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />

              {/* Password Input */}
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 255, 255, 0.1)"
                      : "#F5F5F5",
                    borderColor: isDark
                      ? "rgba(255, 255, 255, 0.2)"
                      : "#E0E0E0",
                    color: isDark ? "#FFFFFF" : "#2A2A2A",
                  },
                ]}
                placeholder="Password"
                placeholderTextColor={
                  isDark ? "rgba(255, 255, 255, 0.5)" : "#999999"
                }
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                selectionColor="transparent"
                underlineColorAndroid="transparent"
                textContentType="none"
              />

              {/* Confirm Password Input - Only show during sign up */}
              {isSignUp && (
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: isDark
                        ? "rgba(255, 255, 255, 0.1)"
                        : "#F5F5F5",
                      borderColor: isDark
                        ? "rgba(255, 255, 255, 0.2)"
                        : "#E0E0E0",
                      color: isDark ? "#FFFFFF" : "#2A2A2A",
                    },
                  ]}
                  placeholder="Confirm Password"
                  placeholderTextColor={
                    isDark ? "rgba(255, 255, 255, 0.5)" : "#999999"
                  }
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  selectionColor="transparent"
                  underlineColorAndroid="transparent"
                  textContentType="none"
                />
              )}

              {/* Sign In/Up Button */}
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: isLoading ? 0.7 : 1,
                  },
                ]}
                onPress={handleSubmit}
                activeOpacity={0.8}
                disabled={isLoading}
              >
                <Text style={styles.primaryButtonText}>
                  {isLoading
                    ? "Preparing your sacred space..."
                    : isSignUp
                    ? "Begin Your Journey"
                    : "Welcome Back"}
                </Text>
              </TouchableOpacity>

              {/* Switch Mode Button */}
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  setIsSignUp(!isSignUp);
                  setConfirmPassword(""); // Clear confirm password when switching modes
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.secondaryButtonText,
                    { color: isDark ? "rgba(255, 255, 255, 0.7)" : "#666666" },
                  ]}
                >
                  {isSignUp
                    ? "Already walking with us? Return to sanctuary"
                    : "Ready to start your spiritual journey?"}
                </Text>
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.dividerContainer}>
                <View
                  style={[styles.divider, { backgroundColor: colors.border }]}
                />
                <Text style={[styles.dividerText, { color: colors.secondary }]}>
                  or
                </Text>
                <View
                  style={[styles.divider, { backgroundColor: colors.border }]}
                />
              </View>

              {/* Google Sign-In Button */}
              <TouchableOpacity
                style={[
                  styles.googleButton,
                  {
                    backgroundColor: isDark ? "#333333" : "#ffffff",
                    borderColor: colors.border,
                  },
                ]}
                onPress={handleGoogleSignIn}
                activeOpacity={0.8}
                disabled={isLoading}
              >
                <View style={styles.socialButtonContent}>
                  <AntDesign
                    name="google"
                    size={20}
                    color="#EA4335"
                    style={styles.socialIcon}
                  />
                  <Text
                    style={[styles.googleButtonText, { color: colors.text }]}
                  >
                    Continue with Google
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 80,
    paddingBottom: 40,
    justifyContent: "space-between",
  },
  header: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    paddingTop: 20,
  },
  heartContainer: {
    width: 80,
    height: 80,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  heartIcon: {
    fontSize: 40,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  title: {
    fontSize: 42,
    fontWeight: "bold",
    marginBottom: 12,
    textAlign: "center",
    letterSpacing: -1,
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Display",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  subtitle: {
    fontSize: 16,
    textAlign: "center",
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  formContainer: {
    paddingBottom: 20,
  },
  formCard: {
    borderRadius: 24,
    padding: 32,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  input: {
    height: 56,
    borderRadius: 16,
    paddingHorizontal: 20,
    marginBottom: 20,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "transparent",
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
      web: {
        fontFamily:
          "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      },
    }),
  },
  primaryButton: {
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  secondaryButton: {
    padding: 12,
    alignItems: "center",
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: "500",
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 15,
    fontSize: 14,
    fontWeight: "500",
  },
  googleButton: {
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: "600",
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  socialButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  socialIcon: {
    marginRight: 12,
  },
});
