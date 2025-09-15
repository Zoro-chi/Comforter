import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ComforterLogo } from "./ComforterLogo";
import { useSafeColors } from "@/hooks/useSafeColors";

const { width, height } = Dimensions.get("window");

interface SplashScreenProps {
  onFinish: () => void;
  autoFinish?: boolean; // Optional prop to control auto-finish behavior
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  autoFinish = true,
}) => {
  // Use safe colors for consistent theming
  const { colors, isDark } = useSafeColors();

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
    }, 1000); // Start dots after 1 seconds

    // Auto finish after 3 seconds for better UX (only when autoFinish is enabled)
    if (autoFinish) {
      const timer = setTimeout(() => {
        onFinish();
      }, 3000);

      return () => clearTimeout(timer);
    }

    return () => {};
  }, [
    fadeAnim,
    scaleAnim,
    heartScaleAnim,
    dotsAnim,
    onFinish,
    isDark,
    autoFinish,
  ]);

  // Create gradient colors using the spiritual gradient colors from Colors.ts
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
          // style={[
          //   styles.iconContainer,
          //   {
          //     transform: [{ scale: heartScaleAnim }],
          //   },
          // ]}
          >
            {/* <BlurView
              intensity={20}
              tint={isDark ? "dark" : "light"}
              style={styles.iconBackground}
            > */}
            {/* Comforter Logo */}
            <ComforterLogo size={250} />
            {/* </BlurView> */}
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
            <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
              Your spiritual sanctuary
            </Text>
            <Text style={[styles.tagline, { color: colors.mutedText }]}>
              Find peace, guidance, and comfort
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
            <LoadingDots color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.mutedText }]}>
              Preparing your spiritual journey...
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
    width: 250,
    height: 250,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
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
    fontSize: 42,
    fontWeight: "bold",
    marginBottom: 12,
    textAlign: "center",
    letterSpacing: -0.5,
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
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 8,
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
  tagline: {
    fontSize: 16,
    fontWeight: "400",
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
    fontSize: 14,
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
});
