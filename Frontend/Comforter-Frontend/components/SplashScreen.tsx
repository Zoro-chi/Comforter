import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Animated,
  StatusBar,
  Platform,
  useColorScheme as useDeviceColorScheme,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { ComforterLogo } from "./ComforterLogo";

const { width, height } = Dimensions.get("window");

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  // Use device color scheme directly instead of ThemeContext
  const deviceColorScheme = useDeviceColorScheme();
  const isDark = deviceColorScheme === "dark";

  // Define basic colors based on theme
  const colors = {
    background: isDark ? "#121212" : "#FFFFFF",
    primary: isDark ? "#7B61FF" : "#5D51FF",
    surface: isDark ? "#1E1E1E" : "#F5F5F5",
    text: isDark ? "#FFFFFF" : "#000000",
  };

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const heartScaleAnim = useRef(new Animated.Value(0)).current;
  const dotsAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Set status bar style
    StatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);

    // Animation sequence
    const animationSequence = Animated.sequence([
      // Fade in background
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      // Heart icon animation
      Animated.spring(heartScaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 4,
        useNativeDriver: true,
      }),
      // Text animation
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 6,
        useNativeDriver: true,
      }),
    ]);

    // Start main animation sequence
    animationSequence.start();

    // Start dots animation after a short delay to ensure it's visible
    setTimeout(() => {
      Animated.timing(dotsAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start();
    }, 1500); // Start dots after 1.5 seconds

    // Auto finish after 3 seconds
    const timer = setTimeout(() => {
      onFinish();
    }, 3500);

    return () => clearTimeout(timer);
  }, [fadeAnim, scaleAnim, heartScaleAnim, dotsAnim, onFinish, isDark]);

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
        {/* Animated background overlay */}
        <Animated.View
          style={[
            styles.overlay,
            {
              opacity: fadeAnim,
            },
          ]}
        >
          {/* App Icon Container */}
          <Animated.View
            style={[
              styles.iconContainer,
              {
                transform: [{ scale: heartScaleAnim }],
              },
            ]}
          >
            <BlurView
              intensity={20}
              tint={isDark ? "dark" : "light"}
              style={styles.iconBackground}
            >
              {/* Comforter Logo */}
              <ComforterLogo size={60} />
            </BlurView>
          </Animated.View>

          {/* App Title and Subtitle */}
          <Animated.View
            style={[
              styles.textContainer,
              {
                transform: [{ scale: scaleAnim }],
                opacity: scaleAnim,
              },
            ]}
          >
            <Text style={[styles.title, { color: colors.text }]}>
              Comforter
            </Text>
            <Text style={[styles.subtitle, { color: colors.text }]}>
              Find spiritual guidance and comfort
            </Text>
            <Text style={[styles.tagline, { color: colors.text }]}>
              Your AI companion for faith
            </Text>
          </Animated.View>

          {/* Loading Animation */}
          <Animated.View
            style={[
              styles.loadingContainer,
              {
                opacity: 1, // Always visible
                transform: [{ translateY: 0 }], // No vertical movement
              },
            ]}
          >
            <LoadingDots color="#E8B66B" />
            <Text style={[styles.loadingText, { color: colors.text }]}>
              Loading...
            </Text>
          </Animated.View>
        </Animated.View>
      </LinearGradient>
    </View>
  );
};

// Loading dots component
const LoadingDots: React.FC<{ color: string }> = ({ color }) => {
  const dot1Anim = useRef(new Animated.Value(0.3)).current;
  const dot2Anim = useRef(new Animated.Value(0.3)).current;
  const dot3Anim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const createDotAnimation = (animValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(animValue, {
            toValue: 1,
            duration: 600,
            delay,
            useNativeDriver: false, // Change to false for opacity animation
          }),
          Animated.timing(animValue, {
            toValue: 0.3,
            duration: 600,
            useNativeDriver: false,
          }),
        ])
      );
    };

    // Start animations immediately
    Animated.parallel([
      createDotAnimation(dot1Anim, 0),
      createDotAnimation(dot2Anim, 200),
      createDotAnimation(dot3Anim, 400),
    ]).start();
  }, []);

  return (
    <View style={styles.dotsContainer}>
      <Animated.View
        style={[
          styles.dot,
          {
            backgroundColor: color,
            opacity: dot1Anim,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.dot,
          {
            backgroundColor: color,
            opacity: dot2Anim,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.dot,
          {
            backgroundColor: color,
            opacity: dot3Anim,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  iconContainer: {
    marginBottom: 60,
  },
  iconBackground: {
    width: 120,
    height: 120,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  heartIcon: {
    width: 60,
    height: 60,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  heartEmoji: {
    fontSize: 32,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  textContainer: {
    alignItems: "center",
    marginBottom: 80,
  },
  title: {
    fontSize: 48,
    fontWeight: "bold",
    marginBottom: 16,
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
    fontSize: 18,
    fontWeight: "500",
    marginBottom: 8,
    textAlign: "center",
    opacity: 0.9,
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  tagline: {
    fontSize: 16,
    fontWeight: "400",
    textAlign: "center",
    opacity: 0.7,
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
  loadingContainer: {
    position: "absolute",
    bottom: 100,
    alignItems: "center",
  },
  dotsContainer: {
    flexDirection: "row",
    marginBottom: 16,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginHorizontal: 6,
    // Add a fallback background color to ensure visibility
    backgroundColor: "#E8B66B", // Default warm gold color
  },
  loadingText: {
    fontSize: 16,
    fontWeight: "500",
    opacity: 0.8,
    ...Platform.select({
      ios: {
        fontFamily: "SF Pro Text",
      },
      android: {
        fontFamily: "Roboto",
      },
    }),
  },
});
