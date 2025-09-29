import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import useDisplayName from "@/hooks/useDisplayName";
import { useTodaysDevotional } from "@/hooks/useTodaysDevotional";
import { useUniqueCardImages } from "@/hooks/useUniqueCardImages";
import { useUserStats } from "@/hooks/useUserStats";
import {
  AntDesign,
  FontAwesome5,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import React, { useEffect } from "react";
import {
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CardBackground } from "../components/CardBackground";
import { ThemedView } from "../components/ThemedView";
import { ThemeToggle } from "../components/ThemeToggle";

export default function HomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const {
    devotional,
    loading: devotionalLoading,
    error: devotionalError,
  } = useTodaysDevotional();
  // Delay non-critical hooks to improve initial load
  const [loadSecondaryData, setLoadSecondaryData] = React.useState(false);

  const {
    recordDevotionalComplete,
    markDevotionalComplete,
    getDevotionalProgress,
  } = useUserStats();

  // Progressive loading - load images immediately as they're critical for LCP
  const {
    images: cardImages,
    loading: imagesLoading,
    refetch: refetchImages,
    clearCache: clearImageCache,
  } = useUniqueCardImages(4);

  // Load secondary data after initial render
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoadSecondaryData(true);
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // Lazy load video players to improve LCP
  const [shouldLoadVideo, setShouldLoadVideo] = React.useState(false);

  // Delay video loading to improve initial page load
  useEffect(() => {
    const videoLoadTimer = setTimeout(() => {
      setShouldLoadVideo(true);
    }, 1000); // Load video after 1 second
    return () => clearTimeout(videoLoadTimer);
  }, []);

  // Video players for expo-video (lazy loaded)
  const videoPlayer = useVideoPlayer(
    shouldLoadVideo ? devotional?.videoUrl || "" : "",
    (player) => {
      if (shouldLoadVideo) {
        player.loop = true;
        player.muted = true;
        player.play();
      }
    }
  );

  const fallbackVideoPlayer = useVideoPlayer(
    shouldLoadVideo
      ? require("../assets/images/3671388-sd_640_360_30fps.mp4")
      : "",
    (player) => {
      if (shouldLoadVideo) {
        player.loop = true;
        player.muted = true;
        player.play();
      }
    }
  );

  // Update video source when devotional changes (only if video should load)
  useEffect(() => {
    if (shouldLoadVideo && devotional?.videoUrl) {
      videoPlayer.replace(devotional.videoUrl);
    }
  }, [devotional?.videoUrl, videoPlayer, shouldLoadVideo]);

  const background = colors.background;
  const card = colors.surface;
  const text = colors.text;
  const secondary = colors.secondary;
  const primary = colors.primary;
  const router = useRouter();

  // Get responsive dimensions for devotional card
  const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
  const isTablet = screenWidth >= 768;
  const isLargeScreen = screenWidth >= 1024;

  // Calculate responsive card dimensions
  const getCardDimensions = () => {
    if (isLargeScreen) {
      // For large screens (laptop+): 4 cards per row, smaller aspect ratio
      return {
        width: "23%" as const,
        aspectRatio: 1.15 as const,
        marginBottom: 8,
      };
    } else if (isTablet) {
      // For tablets: slightly smaller cards
      return {
        width: "47%" as const,
        aspectRatio: 1.1 as const,
        marginBottom: 12,
      };
    } else {
      // For mobile phones: original sizing
      return {
        width: "47%" as const,
        aspectRatio: 1 as const,
        marginBottom: 16,
      };
    }
  };

  // Calculate responsive font sizes for cards
  const getCardFontSizes = () => {
    if (isLargeScreen) {
      return {
        iconSize: 26, // Smaller icon for desktop
        titleSize: 15, // Smaller title
        subtitleSize: 12, // Smaller subtitle
      };
    } else if (isTablet) {
      return {
        iconSize: 30,
        titleSize: 16,
        subtitleSize: 13,
      };
    } else {
      return {
        iconSize: 32, // Original sizes
        titleSize: 17,
        subtitleSize: 14,
      };
    }
  };

  // Calculate responsive devotional card height and width
  const getDevotionalCardHeight = () => {
    const minHeight = 300; // Minimum height for readability
    const maxHeight = 500; // Maximum height to prevent too large cards

    if (isLargeScreen) {
      // For large screens (desktop/large tablet landscape)
      return Math.max(minHeight, Math.min(screenHeight * 0.45, maxHeight));
    } else if (isTablet) {
      // For tablets
      return Math.max(minHeight, Math.min(screenHeight * 0.4, 400));
    } else {
      // For mobile phones
      return Math.max(minHeight, Math.min(screenHeight * 0.35, 350));
    }
  };

  const getDevotionalCardWidth = () => {
    const height = getDevotionalCardHeight();
    // Video aspect ratio is 640x360 (16:9), so width = height * (16/9)
    const videoAspectWidth = height * (16 / 9);
    const maxWidth = 580; // Maximum width for large screens (reduced by 20px)

    if (isLargeScreen) {
      // Use video aspect ratio but cap at maxWidth, and ensure it fits screen
      return Math.min(videoAspectWidth, maxWidth, screenWidth * 0.9);
    } else if (isTablet) {
      // Use video aspect ratio but ensure it fits screen
      return Math.min(videoAspectWidth, screenWidth * 0.85);
    } else {
      // Use video aspect ratio but ensure it fits mobile screen
      return Math.min(videoAspectWidth, screenWidth - 32);
    }
  }; // Display name (uses anonymous prefs if available)
  const displayName = useDisplayName();

  // Completion state
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [completionLoading, setCompletionLoading] = React.useState(false);

  // Dynamic greeting based on device time (cached to prevent flashing)
  const greeting = React.useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    const greetings = [
      "Good",
      "Blessed",
      "Great",
      "Wonderful",
      "Lovely",
      "Joyful",
      "Peaceful",
      "Serene",
      "Radiant",
      "Shining",
      "Glorious",
      "Divine",
      "Sacred",
      "Holy",
    ];

    // Use a deterministic seed based on the day to keep greeting consistent within the same day
    const today = new Date();
    const seed =
      today.getFullYear() * 1000 + today.getMonth() * 100 + today.getDate();
    const seededRandom = seed % greetings.length;
    const word = greetings[seededRandom];

    if (hour < 12) {
      return `${word} Morning`;
    } else if (hour < 18) {
      return `${word} Afternoon`;
    } else {
      return `${word} Evening`;
    }
  }, []); // Empty dependency array means this only runs once per component mount

  // Load devotional completion status
  React.useEffect(() => {
    const loadCompletionStatus = async () => {
      if (!devotional?.id || !user) return;

      try {
        const devotionalIdNumber = Number(devotional.id);
        if (isNaN(devotionalIdNumber)) {
          console.error("Invalid devotional ID:", devotional.id);
          setIsCompleted(false);
          return;
        }

        const progress = await getDevotionalProgress(devotionalIdNumber);
        setIsCompleted(progress.completed);
      } catch (error) {
        console.error("Error loading completion status:", error);
        // If there's an error, assume not completed
        setIsCompleted(false);
      }
    };

    loadCompletionStatus();
  }, [devotional?.id, user]);

  // Refresh completion status when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      const refreshCompletionStatus = async () => {
        if (!devotional?.id || !user) return;

        try {
          const devotionalIdNumber = Number(devotional.id);
          if (isNaN(devotionalIdNumber)) return;

          const progress = await getDevotionalProgress(devotionalIdNumber);
          setIsCompleted(progress.completed);
        } catch (error) {
          console.error("Error refreshing completion status:", error);
        }
      };

      refreshCompletionStatus();
    }, [devotional?.id, user, getDevotionalProgress])
  );

  // Handle mark devotional as complete
  const handleMarkDevotionalComplete = async () => {
    if (!user) {
      Alert.alert("Sign In Required", "Please sign in to track your progress", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign In", onPress: () => router.push("/auth") },
      ]);
      return;
    }

    if (!devotional?.id) {
      Alert.alert("Error", "No devotional available.");
      return;
    }

    const devotionalIdNumber = Number(devotional.id);
    if (isNaN(devotionalIdNumber)) {
      Alert.alert("Error", "Invalid devotional ID.");
      return;
    }

    if (isCompleted) return; // Already completed

    setCompletionLoading(true);
    try {
      const result = await markDevotionalComplete(devotionalIdNumber);

      setIsCompleted(true);

      if (result.newCompletion) {
        Alert.alert(
          "Devotional Complete! 🎉",
          "Great job on completing today's devotional! Your streak and progress have been updated.",
          [{ text: "Continue", style: "default" }]
        );
      } else {
        Alert.alert(
          "Already Completed",
          "You've already completed this devotional. Great work!",
          [{ text: "Continue", style: "default" }]
        );
      }
    } catch (error) {
      console.error("Error marking complete:", error);
      Alert.alert(
        "Error",
        "Failed to mark devotional as complete. Please try again."
      );
    } finally {
      setCompletionLoading(false);
    }
  };

  return (
    <ThemedView style={{ flex: 1, backgroundColor: background }}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.headerContainer}>
          <View style={styles.headerRow}>
            <View style={styles.headerIcons}>
              <ThemeToggle
                size="small"
                position="relative"
                showText={false}
                style={styles.themeToggleButton}
              />
              <TouchableOpacity
                style={styles.avatarButton}
                onPress={() => router.push("/settings")}
              >
                <FontAwesome5 name="user-circle" size={28} color={secondary} />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.greeting, { color: text }]}>
            {greeting}, {displayName}
          </Text>
          <Text style={[styles.subtitle, { color: secondary }]}>
            How can I provide comfort today?
          </Text>
        </View>

        {/* Main Cards */}
        <View
          style={[
            styles.cardGrid,
            isLargeScreen && {
              justifyContent: "space-between",
              paddingHorizontal: 24, // Slightly more padding on large screens
            },
          ]}
        >
          {/* Show skeleton loading for better perceived performance */}
          {imagesLoading && (
            <>
              {[0, 1, 2, 3].map((index) => (
                <View
                  key={`skeleton-${index}`}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface },
                    getCardDimensions(),
                    { opacity: 0.6 },
                  ]}
                >
                  <View
                    style={[
                      styles.skeletonCard,
                      { backgroundColor: colors.border },
                    ]}
                  />
                </View>
              ))}
            </>
          )}

          {/* Actual cards - only show when images are ready */}
          {!imagesLoading && cardImages && (
            <React.Fragment>
              <TouchableOpacity
                style={[
                  styles.card,
                  { backgroundColor: card },
                  getCardDimensions(),
                ]}
                activeOpacity={0.85}
                onPress={() => router.push("/chat")}
              >
                <CardBackground
                  style={{ flex: 1 }}
                  overlayOpacity={0.4}
                  borderRadius={18}
                  backgroundImage={cardImages[0]}
                  onImageError={() => refetchImages(true)}
                  disableAutoFetch={true}
                  priority="high"
                >
                  <MaterialCommunityIcons
                    name="chat-processing-outline"
                    size={getCardFontSizes().iconSize}
                    color={primary}
                    style={styles.cardIcon}
                  />
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().titleSize,
                      },
                    ]}
                  >
                    Chat
                  </Text>
                  <Text
                    style={[
                      styles.cardSubtitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().subtitleSize,
                      },
                    ]}
                  >
                    Talk with your comforter
                  </Text>
                </CardBackground>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.card,
                  { backgroundColor: card },
                  getCardDimensions(),
                ]}
                activeOpacity={0.85}
                onPress={() => router.push("/bookmarks")}
              >
                <CardBackground
                  style={{ flex: 1 }}
                  overlayOpacity={0.4}
                  borderRadius={18}
                  backgroundImage={cardImages[1]}
                  onImageError={() => refetchImages(true)}
                  disableAutoFetch={true}
                  priority="high"
                >
                  <MaterialCommunityIcons
                    name="bookmark"
                    size={getCardFontSizes().iconSize}
                    color={primary}
                    style={styles.cardIcon}
                  />
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().titleSize,
                      },
                    ]}
                  >
                    Bookmarks
                  </Text>
                  <Text
                    style={[
                      styles.cardSubtitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().subtitleSize,
                      },
                    ]}
                  >
                    Saved verses & Highlights
                  </Text>
                </CardBackground>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.card,
                  { backgroundColor: card },
                  getCardDimensions(),
                ]}
                activeOpacity={0.85}
                onPress={() => router.push("/prayers")}
              >
                <CardBackground
                  style={{ flex: 1 }}
                  overlayOpacity={0.4}
                  borderRadius={18}
                  backgroundImage={cardImages[2]}
                  onImageError={() => refetchImages(true)}
                  disableAutoFetch={true}
                  priority="normal"
                >
                  <MaterialCommunityIcons
                    name="hands-pray"
                    size={getCardFontSizes().iconSize}
                    color={primary}
                    style={styles.cardIcon}
                  />
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().titleSize,
                      },
                    ]}
                  >
                    Prayers
                  </Text>
                  <Text
                    style={[
                      styles.cardSubtitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().subtitleSize,
                      },
                    ]}
                  >
                    Create your prayers
                  </Text>
                </CardBackground>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.card,
                  { backgroundColor: card },
                  getCardDimensions(),
                ]}
                activeOpacity={0.85}
                onPress={() => router.push("/personalizedDevotion")}
              >
                <CardBackground
                  style={{ flex: 1 }}
                  overlayOpacity={0.4}
                  borderRadius={18}
                  backgroundImage={cardImages[3]}
                  onImageError={() => refetchImages(true)}
                  disableAutoFetch={true}
                  priority="normal"
                >
                  <MaterialCommunityIcons
                    name="book-plus"
                    size={getCardFontSizes().iconSize}
                    color={primary}
                    style={styles.cardIcon}
                  />
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().titleSize,
                      },
                    ]}
                  >
                    Personal Devotion
                  </Text>
                  <Text
                    style={[
                      styles.cardSubtitle,
                      {
                        color: "#f8f6ff",
                        fontSize: getCardFontSizes().subtitleSize,
                      },
                    ]}
                  >
                    Your personalized daily devotionals
                  </Text>
                </CardBackground>
              </TouchableOpacity>
            </React.Fragment>
          )}
        </View>

        {/* Today's Devotional */}
        {devotionalLoading && (
          <View style={styles.devotionalCardContainer}>
            <View
              style={[
                styles.devotionalCard,
                {
                  height: getDevotionalCardHeight(),
                  width: getDevotionalCardWidth(),
                  backgroundColor: colors.surface,
                  opacity: 0.6,
                },
              ]}
            >
              <View
                style={[
                  styles.skeletonCard,
                  { backgroundColor: colors.border },
                ]}
              />
            </View>
          </View>
        )}
        {devotional && !devotionalLoading && (
          <View style={styles.devotionalCardContainer}>
            <TouchableOpacity
              style={[
                styles.devotionalCard,
                {
                  height: getDevotionalCardHeight(),
                  width: getDevotionalCardWidth(),
                },
              ]}
              onPress={() => router.push("/publicDevotional")}
              activeOpacity={0.9}
            >
              {/* Video Background */}
              {devotional.videoUrl && (
                <VideoView
                  player={videoPlayer}
                  style={styles.videoBackground}
                  contentFit="cover"
                />
              )}

              {/* Fallback to local video if no S3 video */}
              {!devotional.videoUrl && (
                <VideoView
                  player={fallbackVideoPlayer}
                  style={styles.videoBackground}
                  contentFit="cover"
                />
              )}

              {/* Video Overlay */}
              <View style={styles.videoOverlay} />

              {/* Content */}
              <View style={styles.devotionalContent}>
                {/* Header with title */}
                <View style={styles.devotionalHeader}>
                  <Text
                    style={[
                      styles.devotionalTitle,
                      {
                        // color: text,
                        color: "#f8f6ff",
                        textShadowColor: "rgba(0, 0, 0, 0.8)",
                        textShadowOffset: { width: 1, height: 1 },
                        textShadowRadius: 4,
                      },
                    ]}
                  >
                    {devotional?.specialDay || "Today's Devotional"}
                  </Text>
                  {isCompleted && (
                    <View style={styles.completionIndicator}>
                      <Text style={styles.completionText}>Completed ✅</Text>
                    </View>
                  )}
                  <AntDesign name="book" size={22} color={secondary} />
                </View>

                {/* Title */}
                <Text
                  style={[
                    styles.devotionalHeading,
                    {
                      // color: text,
                      color: "#f8f6ff",
                      textShadowColor: "rgba(0, 0, 0, 0.8)",
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 4,
                    },
                  ]}
                >
                  {devotional.title}
                </Text>

                {/* Verse excerpt */}
                <Text
                  style={[
                    styles.devotionalVerse,
                    {
                      color: secondary,
                      textShadowColor: "rgba(0, 0, 0, 0.8)",
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 3,
                    },
                  ]}
                >
                  {devotional.anchorVerse.length > 100
                    ? `${devotional.anchorVerse.substring(0, 100)}...`
                    : devotional.anchorVerse}
                </Text>

                {/* Read more text */}
                <Text
                  style={[
                    styles.readMore,
                    {
                      color: primary,
                      textShadowColor: "rgba(0, 0, 0, 0.7)",
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 3,
                    },
                  ]}
                >
                  Read More
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Devotional Error or Loading State */}
        {devotionalLoading ? (
          <View style={styles.devotionalLoading}>
            <Text style={[styles.devotionalHeading, { color: secondary }]}>
              Loading today&apos;s devotional...
            </Text>
          </View>
        ) : devotionalError || !devotional ? (
          <View style={styles.devotionalError}>
            <Text style={[styles.devotionalHeading, { color: text }]}>
              Devotional Coming Soon
            </Text>
            <Text style={[styles.devotionalVerse, { color: secondary }]}>
              Check back later for today&apos;s spiritual inspiration
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
    paddingHorizontal: 0,
    backgroundColor: "transparent",
  },
  headerContainer: {
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingHorizontal: 24,
    paddingBottom: 24,
    backgroundColor: "transparent",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  logoIcon: {
    marginRight: 8,
  },
  logo: {
    width: 120,
    height: 32,
    flex: 1,
  },
  logoText: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.5,
    flex: 1,
  },
  headerIcons: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
    flex: 1,
  },
  iconButton: {
    marginRight: 8,
    backgroundColor: "rgba(0,0,0,0.04)",
    borderRadius: 20,
    padding: 6,
  },
  avatarButton: {
    backgroundColor: "rgba(0,0,0,0.04)",
    borderRadius: 20,
    padding: 4,
  },
  themeToggleButton: {
    marginRight: 8,
  },
  greeting: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "400",
    marginBottom: 8,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  card: {
    width: "47%",
    aspectRatio: 1,
    borderRadius: 18,
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 2,
  },
  cardIcon: {
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
    opacity: 0.8,
  },
  devotionalCardContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 16,
    paddingHorizontal: 16,
  },
  devotionalCard: {
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden", // Ensures video doesn't extend beyond border radius
    position: "relative",
  },
  videoBackground: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.25)", // Darker overlay for better text readability
  },
  devotionalContent: {
    position: "relative",
    zIndex: 1,
    padding: 20, // Move padding here from devotionalCard
    flex: 1,
    justifyContent: "flex-start",
    gap: 9, // Space between elements
  },
  devotionalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6, // Reduced from 8
    gap: 8,
  },
  completionIndicator: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  completionText: {
    fontSize: 15,
    color: "#4CAF50",
    fontWeight: "700",
  },
  devotionalTitle: {
    fontSize: 20, // Increased from 15
    fontWeight: "600", // Increased from 700
    flex: 1,
  },
  devotionalHeading: {
    fontSize: 20, // Increased from 17
    fontWeight: "600", // Increased from 600
    marginBottom: 2, // Reduced from 4
    lineHeight: 24, // Added for better spacing
  },
  devotionalVerse: {
    fontSize: 18, // Increased from 14
    fontWeight: "600", // Increased from 400
    marginBottom: 6, // Reduced from 8
    opacity: 0.85,
    lineHeight: 20, // Added for better spacing
  },
  readMore: {
    fontSize: 17, // Increased from 15
    fontWeight: "800", // Increased from 600
    marginTop: 0, // Reduced from 2
    textDecorationLine: "underline",
  },
  devotionalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    gap: 12,
  },
  readMoreButton: {
    flex: 1,
  },
  completeButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    minWidth: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  completeButtonText: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  devotionalLoading: {
    alignItems: "center",
    paddingVertical: 16,
  },
  devotionalError: {
    alignItems: "center",
    paddingVertical: 8,
  },
  skeletonCard: {
    width: "100%",
    height: "100%",
    borderRadius: 16,
    opacity: 0.3,
  },
});
