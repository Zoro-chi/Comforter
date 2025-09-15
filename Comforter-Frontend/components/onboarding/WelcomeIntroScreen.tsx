import { useSafeColors } from "@/hooks/useSafeColors";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  Animated,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ComforterLogo } from "../ComforterLogo";

interface WelcomeIntroScreenProps {
  onBeginJourney: () => void;
}

export default function WelcomeIntroScreen({
  onBeginJourney,
}: WelcomeIntroScreenProps) {
  const { colors, isDark } = useSafeColors();

  // Animation values for gentle entrance
  const fadeAnim = useState(new Animated.Value(0))[0];
  const slideAnim = useState(new Animated.Value(50))[0];
  const logoAnim = useState(new Animated.Value(0))[0];

  useEffect(() => {
    // Staggered gentle animations
    Animated.sequence([
      Animated.timing(logoAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  // Create gradient colors using Colors.ts
  const gradientColors = isDark
    ? ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const)
    : ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const);

  return (
    <View style={styles.container}>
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
          {/* Logo Section with Animation */}
          <Animated.View
            style={[
              styles.logoSection,
              {
                opacity: logoAnim,
                transform: [
                  {
                    scale: logoAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <ComforterLogo size={250} />
            <Text style={[styles.appTitle, { color: colors.text }]}>
              Comforter
            </Text>
          </Animated.View>

          {/* Welcome Content */}
          <Animated.View
            style={[
              styles.contentSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Main Welcome Message */}
            <Text style={[styles.welcomeTitle, { color: colors.text }]}>
              Welcome to your spiritual sanctuary
            </Text>

            <Text
              style={[styles.welcomeSubtitle, { color: colors.secondaryText }]}
            >
              A place of comfort, guidance, and peace for your spiritual journey
            </Text>

            {/* Feature Highlights */}
            <View style={styles.featuresContainer}>
              <View style={styles.featureItem}>
                <View
                  style={[
                    styles.featureIcon,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  <Ionicons name="heart" size={24} color={colors.primary} />
                </View>
                <View style={styles.featureText}>
                  <Text style={[styles.featureTitle, { color: colors.text }]}>
                    Personalized Guidance
                  </Text>
                  <Text
                    style={[
                      styles.featureDescription,
                      { color: colors.mutedText },
                    ]}
                  >
                    Receive spiritual support tailored to your unique path
                  </Text>
                </View>
              </View>

              <View style={styles.featureItem}>
                <View
                  style={[
                    styles.featureIcon,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  <Ionicons name="book" size={24} color={colors.primary} />
                </View>
                <View style={styles.featureText}>
                  <Text style={[styles.featureTitle, { color: colors.text }]}>
                    Daily Wisdom
                  </Text>
                  <Text
                    style={[
                      styles.featureDescription,
                      { color: colors.mutedText },
                    ]}
                  >
                    Discover verses, prayers, and reflections for each day
                  </Text>
                </View>
              </View>

              <View style={styles.featureItem}>
                <View
                  style={[
                    styles.featureIcon,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  <Ionicons name="people" size={24} color={colors.primary} />
                </View>
                <View style={styles.featureText}>
                  <Text style={[styles.featureTitle, { color: colors.text }]}>
                    Community Support
                  </Text>
                  <Text
                    style={[
                      styles.featureDescription,
                      { color: colors.mutedText },
                    ]}
                  >
                    Connect with others on similar spiritual journeys
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Action Buttons */}
          <Animated.View
            style={[
              styles.buttonSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Primary CTA - Begin Journey */}
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={onBeginJourney}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>Begin Your Journey</Text>
              <AntDesign
                name="arrowright"
                size={20}
                color="##f8f6ff"
                style={styles.buttonIcon}
              />
            </TouchableOpacity>

            {/* Privacy Note */}
            <Text style={[styles.privacyNote, { color: colors.secondary }]}>
              Your spiritual journey is private and sacred. We respect your
              privacy at every step.
            </Text>
          </Animated.View>
        </ScrollView>
      </LinearGradient>
    </View>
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
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 40,
  },
  logoSection: {
    alignItems: "center",
    marginBottom: 40,
  },
  appTitle: {
    fontSize: 48,
    fontWeight: "bold",
    marginTop: 16,
    textAlign: "center",
    letterSpacing: -1,
  },
  contentSection: {
    flex: 1,
    marginBottom: 40,
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 40,
  },
  welcomeSubtitle: {
    fontSize: 18,
    textAlign: "center",
    marginBottom: 40,
    lineHeight: 26,
    paddingHorizontal: 10,
  },
  featuresContainer: {
    gap: 24,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 8,
  },
  featureIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  featureText: {
    flex: 1,
    paddingTop: 4,
  },
  featureTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 16,
    lineHeight: 22,
  },
  buttonSection: {
    gap: 16,
  },
  primaryButton: {
    height: 56,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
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
    marginRight: 8,
  },
  buttonIcon: {
    marginLeft: 4,
  },
  privacyNote: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    paddingHorizontal: 16,
    fontStyle: "italic",
  },
});
