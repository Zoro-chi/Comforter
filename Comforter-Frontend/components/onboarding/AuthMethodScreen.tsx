import { useAuth } from "@/contexts/AuthContext";
import { useOnboarding } from "@/contexts/OnboardingContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/hooks/useToast";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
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
import { isValidInput, sanitizeInput } from "../../utils/inputSanitizer";

interface AuthMethodScreenProps {
  onNext: () => void;
  onBack: () => void;
  onAuthSuccess: () => void;
}

// Authentication method options
const AUTH_METHODS = [
  {
    id: "email",
    title: "Email & Password",
    subtitle: "Create your secure sanctuary",
    icon: "mail-outline",
    iconType: "ionicons" as const,
    color: "#6366F1",
    description: "A traditional path with full control over your account",
    disabled: false,
  },
  {
    id: "google",
    title: "Continue with Google",
    subtitle: "Quick and secure",
    icon: "google",
    iconType: "antdesign" as const,
    color: "#EA4335",
    description: "Use your Google account for seamless access",
    disabled: false,
  },
  {
    id: "facebook",
    title: "Continue with Facebook",
    subtitle: "Connect with ease",
    icon: "sharealt",
    iconType: "antdesign" as const,
    color: "#1877F2",
    description: "Use your Facebook account to join our community",
    disabled: true, // Not implemented yet
  },
  {
    id: "anonymous",
    title: "Continue as Guest",
    subtitle: "Explore without commitment",
    icon: "person-outline",
    iconType: "ionicons" as const,
    color: "#8B5CF6",
    description: "Start your journey privately, upgrade anytime",
    disabled: false,
  },
] as const;

export default function AuthMethodScreen({
  onNext,
  onBack,
  onAuthSuccess,
}: AuthMethodScreenProps) {
  const { colors, isDark } = useTheme();
  const { onboardingData, setAuthMethod, setAnonymousMode } = useOnboarding();
  const {
    user,
    firebaseUser,
    signInWithGoogle,
    signUp,
    signIn,
    signInAnonymously,
    updateAnonymousPreferences,
  } = useAuth();
  const toast = useToast();

  const [selectedMethod, setSelectedMethod] = useState<string | null>(
    onboardingData.authMethod || null
  );
  const [isLoading, setIsLoading] = useState(false);

  // Email form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Refs for focus management
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  // Track if this is the initial load to avoid auto-advancing for already authenticated users
  const isInitialLoad = useRef(true);

  // Animation values
  const fadeAnim = useState(new Animated.Value(0))[0];
  const slideAnim = useState(new Animated.Value(30))[0];
  const emailFormAnim = useState(new Animated.Value(0))[0];

  // Fallback color for disabled items
  const disabledColor = colors.secondary + "60";

  useEffect(() => {
    // Gentle entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Set initial load to false after first render
  useEffect(() => {
    const timer = setTimeout(() => {
      isInitialLoad.current = false;
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // Animate email form expansion/collapse
  useEffect(() => {
    if (selectedMethod === "email") {
      Animated.timing(emailFormAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: false, // We need layout animation
      }).start(() => {
        // Focus email field when form expands
        setTimeout(() => emailRef.current?.focus(), 100);
      });
    } else {
      Animated.timing(emailFormAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [selectedMethod]);

  // Monitor auth state changes and auto-proceed when authentication is successful
  // but only if it's a new authentication (not from a previous session)
  useEffect(() => {
    if (firebaseUser && (user || firebaseUser.isAnonymous)) {
      // console.log("Authentication detected", {
      //   isInitialLoad: isInitialLoad.current,
      //   firebaseUser: !!firebaseUser,
      //   user: !!user,
      // });

      // Only auto-proceed if this is NOT the initial load
      // (meaning user just authenticated, not that they were already authenticated)
      if (!isInitialLoad.current) {
        // console.log(
        //   "Authentication detected during user action, proceeding to next step"
        // );
        setIsLoading(false);
        onAuthSuccess();
      } else {
        // console.log(
        //   "User already authenticated from previous session, showing auth options"
        // );
        setIsLoading(false);
      }
    }
  }, [firebaseUser, user, onAuthSuccess]);

  // Create gradient colors
  const gradientColors = isDark
    ? ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const)
    : ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const);

  // Email form validation
  const validateEmailForm = () => {
    if (!email.trim()) {
      toast.error("Please enter your email address.", "", 4000);
      return false;
    }

    if (!email.includes("@") || !email.includes(".")) {
      toast.error("Please enter a valid email address.", "", 4000);
      return false;
    }

    if (!password.trim()) {
      toast.error("Please enter your password.", "", 4000);
      return false;
    }

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters long.", "", 4000);
      return false;
    }

    if (isSignUp && password !== confirmPassword) {
      toast.error("Please make sure passwords match.", "", 4000);
      return false;
    }

    return true;
  };

  // Check if continue button should be enabled
  const isButtonEnabled = () => {
    if (!selectedMethod) return false;

    if (selectedMethod === "email") {
      const hasEmail = email.trim().length > 0;
      const hasPassword = password.trim().length > 0;
      const hasConfirmPassword = !isSignUp || confirmPassword.trim().length > 0;

      return hasEmail && hasPassword && hasConfirmPassword;
    }

    // For other auth methods (Google, Anonymous), enable if method is selected
    return true;
  };

  const handleEmailAuth = async () => {
    if (!validateEmailForm()) return;

    setIsLoading(true);
    isInitialLoad.current = false; // Mark that user is performing an action
    try {
      if (isSignUp) {
        // Get the user's chosen name from onboarding data
        // console.log("AuthMethodScreen: Full onboardingData:", onboardingData);
        // console.log(
        //   "AuthMethodScreen: userProfile.name:",
        //   onboardingData.userProfile.name
        // );
        // console.log(
        //   "AuthMethodScreen: userProfile.nickname:",
        //   onboardingData.userProfile.nickname
        // );
        const displayName =
          onboardingData.userProfile.nickname ||
          onboardingData.userProfile.name ||
          "User";
        // console.log(
        //   "AuthMethodScreen: Final displayName for signUp:",
        //   displayName
        // );
        await signUp(email, password, displayName);
      } else {
        await signIn(email, password);
      }
      // Don't call onAuthSuccess() here - let the useEffect handle it when auth state changes
    } catch (error: any) {
      console.error("Email auth error:", error);
      setIsLoading(false); // Reset loading state on error

      let errorMessage = "Something went wrong. Please try again.";

      // Handle specific Firebase auth errors
      if (error.code === "auth/invalid-credential") {
        if (isSignUp) {
          errorMessage =
            "Unable to create account. Please check your details and try again.";
        } else {
          errorMessage =
            "Invalid email or password. Please check your credentials and try again.";
        }
      } else if (error.code === "auth/user-not-found") {
        errorMessage =
          "No account found with this email. Would you like to create a new account?";
      } else if (error.code === "auth/wrong-password") {
        errorMessage = "Incorrect password. Please try again.";
      } else if (error.code === "auth/email-already-in-use") {
        errorMessage =
          "An account with this email already exists. Please sign in instead.";
      } else if (error.code === "auth/weak-password") {
        errorMessage =
          "Password is too weak. Please choose a stronger password.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      }

      toast.error(errorMessage, "", 5000);
    }
  };

  const handleMethodSelect = (methodId: string) => {
    setSelectedMethod(methodId);
    setAuthMethod(methodId as typeof onboardingData.authMethod);
  };

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    isInitialLoad.current = false; // Mark that user is performing an action
    try {
      await signInWithGoogle();
      // Don't call onAuthSuccess() here - let the useEffect handle it when auth state changes
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      setIsLoading(false); // Reset loading state on error
      toast.error(
        error.message ||
          "We couldn't connect with Google right now. Please try another way to join us.",
        "",
        5000
      );
    }
  };

  const handleContinue = async () => {
    if (!selectedMethod) {
      toast.error(
        "Please select how you'd like to connect with us to continue your spiritual journey.",
        "",
        4000
      );
      return;
    }

    try {
      switch (selectedMethod) {
        case "google":
          setIsLoading(true);
          await handleGoogleAuth();
          break;

        case "facebook":
          Alert.alert(
            "Coming Soon",
            "Facebook authentication will be available in a future update. Please choose another method for now."
          );
          return;

        case "anonymous":
          setIsLoading(true);
          isInitialLoad.current = false; // Mark that user is performing an action
          try {
            await signInAnonymously();
            setAnonymousMode(true);
            // Don't call onAuthSuccess() here - let the useEffect handle it when auth state changes
          } catch (error) {
            setIsLoading(false);
            console.error("Anonymous sign-in error:", error);
            toast.error(
              "Failed to sign in anonymously. Please try again.",
              "",
              4000
            );
          }
          break;

        case "email":
          await handleEmailAuth();
          break;

        default:
          toast.error("Please choose a valid authentication method.", "", 4000);
          break;
      }
    } catch (error) {
      console.error("Auth method error:", error);
      toast.error(
        "Something went wrong. Please try selecting another method.",
        "",
        4000
      );
    } finally {
      setIsLoading(false);
    }
  };

  const renderIcon = (method: (typeof AUTH_METHODS)[number]) => {
    const disabledColor = colors.secondary + "60"; // Fallback for disabled color
    const iconProps = {
      size: 28,
      color: method.disabled ? disabledColor : method.color,
    };

    switch (method.iconType) {
      case "ionicons":
        return <Ionicons name={method.icon as any} {...iconProps} />;
      case "antdesign":
        return <AntDesign name={method.icon as any} {...iconProps} />;
      default:
        return <Ionicons name="help-outline" {...iconProps} />;
    }
  };

  const handleEmailChange = (text: string) => {
    const sanitized = sanitizeInput(text);
    if (isValidInput(sanitized)) {
      setEmail(sanitized);
    } else {
      setEmail(""); // Optionally show a warning
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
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
          <Animated.View
            style={[
              styles.content,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.text }]}>
                Choose your path
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                How would you like to connect with our spiritual community?
              </Text>
            </View>

            {/* Authentication Methods */}
            <View style={styles.methodsContainer}>
              {AUTH_METHODS.map((method) => (
                <TouchableOpacity
                  key={method.id}
                  style={[
                    styles.methodCard,
                    {
                      backgroundColor:
                        selectedMethod === method.id
                          ? colors.primary + "20"
                          : colors.surface,
                      borderColor:
                        selectedMethod === method.id
                          ? colors.primary
                          : colors.border,
                      opacity: method.disabled ? 0.6 : 1,
                    },
                  ]}
                  onPress={() =>
                    !method.disabled && handleMethodSelect(method.id)
                  }
                  activeOpacity={method.disabled ? 0.6 : 0.7}
                  disabled={method.disabled}
                >
                  <View style={styles.methodHeader}>
                    <View
                      style={[
                        styles.methodIconContainer,
                        {
                          backgroundColor: method.disabled
                            ? disabledColor + "20"
                            : method.color + "20",
                        },
                      ]}
                    >
                      {renderIcon(method)}
                    </View>

                    <View style={styles.methodInfo}>
                      <View style={styles.methodTitleRow}>
                        <Text
                          style={[
                            styles.methodTitle,
                            {
                              color: method.disabled
                                ? disabledColor
                                : colors.text,
                            },
                          ]}
                        >
                          {method.title}
                        </Text>
                        {method.disabled && (
                          <Text
                            style={[
                              styles.comingSoonBadge,
                              { color: colors.secondary },
                            ]}
                          >
                            Soon
                          </Text>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.methodSubtitle,
                          {
                            color: method.disabled
                              ? disabledColor
                              : colors.secondary,
                          },
                        ]}
                      >
                        {method.subtitle}
                      </Text>
                    </View>

                    {selectedMethod === method.id && !method.disabled && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={colors.primary}
                      />
                    )}
                  </View>

                  <Text
                    style={[
                      styles.methodDescription,
                      {
                        color: method.disabled
                          ? disabledColor
                          : colors.secondary,
                      },
                    ]}
                  >
                    {method.description}
                  </Text>

                  {/* Email Form Expansion */}
                  {method.id === "email" && selectedMethod === "email" && (
                    <Animated.View
                      style={[
                        styles.emailFormContainer,
                        {
                          height: emailFormAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, isSignUp ? 320 : 240],
                          }),
                          opacity: emailFormAnim,
                        },
                      ]}
                    >
                      <View style={styles.emailFormContent}>
                        {/* Toggle Sign In/Sign Up */}
                        <View style={styles.authToggleContainer}>
                          <TouchableOpacity
                            style={[
                              styles.authToggleButton,
                              {
                                backgroundColor: isSignUp
                                  ? colors.primary
                                  : colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                            onPress={() => {
                              setIsSignUp(true);
                              setConfirmPassword("");
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.authToggleText,
                                {
                                  color: isSignUp ? "#FFFFFF" : colors.text,
                                },
                              ]}
                            >
                              Sign Up
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.authToggleButton,
                              {
                                backgroundColor: !isSignUp
                                  ? colors.primary
                                  : colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                            onPress={() => {
                              setIsSignUp(false);
                              setConfirmPassword("");
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.authToggleText,
                                {
                                  color: !isSignUp ? "#FFFFFF" : colors.text,
                                },
                              ]}
                            >
                              Sign In
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {/* Email Input */}
                        <View style={styles.inputContainer}>
                          <View
                            style={[
                              styles.inputWrapper,
                              {
                                borderColor: colors.border,
                                backgroundColor: colors.background,
                              },
                            ]}
                          >
                            <Ionicons
                              name="mail-outline"
                              size={20}
                              color={colors.secondary}
                              style={styles.inputIcon}
                            />
                            <TextInput
                              ref={emailRef}
                              style={[styles.textInput, { color: colors.text }]}
                              placeholder="Enter your email"
                              placeholderTextColor={colors.secondary}
                              value={email}
                              onChangeText={handleEmailChange}
                              keyboardType="email-address"
                              autoCapitalize="none"
                              autoCorrect={false}
                              autoComplete="email"
                              textContentType="emailAddress"
                              accessibilityLabel="Email address"
                              accessibilityHint="Enter your email address"
                              returnKeyType="next"
                              onSubmitEditing={() =>
                                passwordRef.current?.focus()
                              }
                              blurOnSubmit={false}
                            />
                          </View>
                        </View>

                        {/* Password Input */}
                        <View style={styles.inputContainer}>
                          <View
                            style={[
                              styles.inputWrapper,
                              {
                                borderColor: colors.border,
                                backgroundColor: colors.background,
                              },
                            ]}
                          >
                            <Ionicons
                              name="lock-closed-outline"
                              size={20}
                              color={colors.secondary}
                              style={styles.inputIcon}
                            />
                            <TextInput
                              ref={passwordRef}
                              style={[styles.textInput, { color: colors.text }]}
                              placeholder="Enter your password"
                              placeholderTextColor={colors.secondary}
                              value={password}
                              onChangeText={setPassword}
                              secureTextEntry={!showPassword}
                              autoCapitalize="none"
                              autoCorrect={false}
                              autoComplete="password"
                              textContentType={
                                isSignUp ? "newPassword" : "password"
                              }
                              accessibilityLabel="Password"
                              accessibilityHint="Enter your password"
                              returnKeyType={isSignUp ? "next" : "done"}
                              onSubmitEditing={() => {
                                if (isSignUp) {
                                  confirmPasswordRef.current?.focus();
                                } else {
                                  handleEmailAuth();
                                }
                              }}
                              blurOnSubmit={!isSignUp}
                            />
                            <TouchableOpacity
                              onPress={() => setShowPassword(!showPassword)}
                              style={styles.eyeIcon}
                            >
                              <Ionicons
                                name={
                                  showPassword
                                    ? "eye-off-outline"
                                    : "eye-outline"
                                }
                                size={20}
                                color={colors.secondary}
                              />
                            </TouchableOpacity>
                          </View>
                        </View>

                        {/* Confirm Password Input (Sign Up Only) */}
                        {isSignUp && (
                          <View style={styles.inputContainer}>
                            <View
                              style={[
                                styles.inputWrapper,
                                {
                                  borderColor: colors.border,
                                  backgroundColor: colors.background,
                                },
                              ]}
                            >
                              <Ionicons
                                name="lock-closed-outline"
                                size={20}
                                color={colors.secondary}
                                style={styles.inputIcon}
                              />
                              <TextInput
                                ref={confirmPasswordRef}
                                style={[
                                  styles.textInput,
                                  { color: colors.text },
                                ]}
                                placeholder="Confirm your password"
                                placeholderTextColor={colors.secondary}
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                secureTextEntry={!showConfirmPassword}
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="password"
                                textContentType="newPassword"
                                accessibilityLabel="Confirm password"
                                accessibilityHint="Re-enter your password to confirm"
                                returnKeyType="done"
                                onSubmitEditing={handleEmailAuth}
                              />
                              <TouchableOpacity
                                onPress={() =>
                                  setShowConfirmPassword(!showConfirmPassword)
                                }
                                style={styles.eyeIcon}
                              >
                                <Ionicons
                                  name={
                                    showConfirmPassword
                                      ? "eye-off-outline"
                                      : "eye-outline"
                                  }
                                  size={20}
                                  color={colors.secondary}
                                />
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    </Animated.View>
                  )}
                </TouchableOpacity>
              ))}
            </View>

            {/* Info Section */}
            <View style={styles.infoContainer}>
              <View style={styles.infoCard}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.infoIcon}
                />
                <View style={styles.infoContent}>
                  <Text style={[styles.infoTitle, { color: colors.text }]}>
                    Your privacy is sacred
                  </Text>
                  <Text style={[styles.infoText, { color: colors.secondary }]}>
                    We protect your spiritual journey with industry-standard
                    security. You can always change your connection method
                    later.
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>
        </ScrollView>

        {/* Navigation Buttons */}
        <View
          style={[
            styles.navigationContainer,
            { backgroundColor: colors.background + "F0" },
          ]}
        >
          <TouchableOpacity
            style={[styles.backButton, { borderColor: colors.border }]}
            onPress={onBack}
            activeOpacity={0.7}
            disabled={isLoading}
          >
            <AntDesign name="arrowleft" size={20} color={colors.text} />
            <Text style={[styles.backButtonText, { color: colors.text }]}>
              Back
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.nextButton,
              {
                backgroundColor: isButtonEnabled()
                  ? colors.primary
                  : colors.border,
                opacity: isButtonEnabled() && !isLoading ? 1 : 0.6,
              },
            ]}
            onPress={handleContinue}
            activeOpacity={0.8}
            disabled={!isButtonEnabled() || isLoading}
          >
            <Text style={styles.nextButtonText}>
              {isLoading
                ? "Connecting..."
                : selectedMethod === "email"
                ? isSignUp
                  ? "Create Account"
                  : "Sign In"
                : "Continue"}
            </Text>
            <AntDesign name="arrowright" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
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
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 120, // Space for navigation
  },
  content: {
    flex: 1,
  },
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  methodsContainer: {
    gap: 16,
    marginBottom: 32,
  },
  methodCard: {
    borderRadius: 20,
    borderWidth: 2,
    padding: 20,
  },
  methodHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  methodIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  methodInfo: {
    flex: 1,
  },
  methodTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  methodTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  comingSoonBadge: {
    fontSize: 12,
    fontWeight: "500",
    textTransform: "uppercase",
    opacity: 0.7,
  },
  methodSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  methodDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  infoContainer: {
    marginTop: 16,
  },
  infoCard: {
    flexDirection: "row",
    padding: 16,
    borderRadius: 16,
    backgroundColor: "rgba(0, 0, 0, 0.03)",
  },
  infoIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  navigationContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
    paddingBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: "500",
    marginLeft: 8,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  nextButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    marginRight: 8,
  },
  // Email form styles
  emailFormContainer: {
    overflow: "hidden",
    marginTop: 16,
  },
  emailFormContent: {
    padding: 16,
    gap: 16,
  },
  authToggleContainer: {
    flexDirection: "row",
    borderRadius: 12,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    padding: 4,
  },
  authToggleButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
  },
  authToggleText: {
    fontSize: 14,
    fontWeight: "500",
  },
  inputContainer: {
    gap: 4,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 12,
  },
  eyeIcon: {
    padding: 4,
  },
});
