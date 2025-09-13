import React from "react";
import {
  ScrollView,
  Text,
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  Share,
  Alert,
} from "react-native";
import { useRouter, useLocalSearchParams, Stack } from "expo-router";
import { AntDesign, MaterialIcons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useTodaysDevotional } from "@/hooks/useTodaysDevotional";
import { useUserStats } from "@/hooks/useUserStats";
import { useVerseContent } from "@/hooks/useVerseContent";
import {
  publicDevotionalService,
  TodaysDevotional,
} from "@/services/publicDevotionalService";
import { publicDevotionalInteractionService } from "@/services/publicDevotionalInteractionService";
import { ThemedView } from "@/components/ThemedView";

export default function PublicDevotionalScreen() {
  const router = useRouter();
  const { date } = useLocalSearchParams();
  const { colors } = useTheme();
  const { user } = useAuth();
  const {
    devotional: todaysDevotional,
    loading,
    error,
  } = useTodaysDevotional();
  const {
    recordDevotionalComplete,
    markDevotionalComplete,
    getDevotionalProgress,
  } = useUserStats();

  const [specificDevotional, setSpecificDevotional] =
    React.useState<TodaysDevotional | null>(null);
  const [specificLoading, setSpecificLoading] = React.useState(false);
  const [specificError, setSpecificError] = React.useState<string | null>(null);

  // Interaction state
  const [liked, setLiked] = React.useState(false);
  const [likesCount, setLikesCount] = React.useState(0);
  const [commentsCount, setCommentsCount] = React.useState(0);
  const [interactionsLoading, setInteractionsLoading] = React.useState(true);
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [completionLoading, setCompletionLoading] = React.useState(false);

  // If a specific date is requested, fetch that devotional
  React.useEffect(() => {
    if (date && typeof date === "string") {
      setSpecificLoading(true);
      publicDevotionalService
        .getDevotionalByDate(date)
        .then(setSpecificDevotional)
        .catch(() => setSpecificError("Failed to load devotional"))
        .finally(() => setSpecificLoading(false));
    }
  }, [date]);

  // Use specific devotional if date provided, otherwise use today's
  const currentDevotional = specificDevotional || todaysDevotional;
  const isLoading = specificLoading || loading;
  const currentError = specificError || error;

  // Fetch actual verse content for the anchor verse
  const {
    verseContent,
    loading: verseLoading,
    error: verseError,
  } = useVerseContent(
    currentDevotional?.anchorVerse || "",
    "KJV" // You can make this configurable based on user preferences
  );

  // Load interaction data (stats and like status)
  React.useEffect(() => {
    const loadInteractions = async () => {
      if (!currentDevotional?.id) return;

      setInteractionsLoading(true);
      try {
        // Load stats
        const stats =
          await publicDevotionalInteractionService.getDevotionalStats(
            currentDevotional.id
          );
        setLikesCount(stats.likes);
        setCommentsCount(stats.comments);

        // Load like status if user is authenticated
        if (user) {
          const likeStatus =
            await publicDevotionalInteractionService.getLikeStatus(
              currentDevotional.id
            );
          setLiked(likeStatus.liked);
        }
      } catch (error) {
        console.error("Error loading interactions:", error);
      } finally {
        setInteractionsLoading(false);
      }
    };

    loadInteractions();
  }, [currentDevotional?.id, user]);

  // Load devotional completion status
  React.useEffect(() => {
    const loadCompletionStatus = async () => {
      if (!currentDevotional?.id || !user) return;

      try {
        const devotionalIdNumber = Number(currentDevotional.id);
        if (isNaN(devotionalIdNumber)) {
          console.error("Invalid devotional ID:", currentDevotional.id);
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
  }, [currentDevotional?.id, user]);

  // Handle like button press
  const handleLike = async () => {
    console.log(
      "Like button pressed, user:",
      user ? "Authenticated" : "Not authenticated"
    );

    if (!user) {
      Alert.alert("Sign In Required", "Please sign in to like devotionals", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign In", onPress: () => router.push("/auth") },
      ]);
      return;
    }

    if (!currentDevotional?.id) {
      console.log("No devotional ID available");
      return;
    }

    // Double-check authentication is ready
    const isAuthenticated =
      await publicDevotionalInteractionService.isUserAuthenticated();
    if (!isAuthenticated) {
      Alert.alert(
        "Authentication Error",
        "Please sign in again to like devotionals",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/auth") },
        ]
      );
      return;
    }

    console.log(
      "Attempting to toggle like for devotional:",
      currentDevotional.id
    );

    try {
      const response = await publicDevotionalInteractionService.toggleLike(
        currentDevotional.id,
        user?.name || undefined
      );
      console.log("Like response:", response);
      setLiked(response.liked);
      setLikesCount(response.likes);
      setCommentsCount(response.comments);
    } catch (error) {
      console.error("Like error:", error);
      if (error instanceof Error && error.message.includes("sign in")) {
        Alert.alert(
          "Authentication Required",
          "Please sign in to like devotionals",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Sign In", onPress: () => router.push("/auth") },
          ]
        );
      } else {
        Alert.alert(
          "Error",
          error instanceof Error ? error.message : "Failed to update like"
        );
      }
    }
  };

  // Handle share
  const handleShare = async () => {
    if (!currentDevotional) return;

    const shareText = `${
      currentDevotional.title
    }\n\n${currentDevotional.devotionalText?.slice(
      0,
      240
    )}...\n\nRead the full devotional in the Comforter app!`;

    try {
      await Share.share({
        message: shareText,
        title: currentDevotional.title,
      });
    } catch (error) {
      console.error("Error sharing:", error);
    }
  };

  // Handle mark as complete
  const handleMarkComplete = async () => {
    if (!user) {
      Alert.alert("Sign In Required", "Please sign in to track your progress", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign In", onPress: () => router.push("/auth") },
      ]);
      return;
    }

    if (!currentDevotional?.id) {
      Alert.alert("Error", "No devotional selected.");
      return;
    }

    const devotionalIdNumber = Number(currentDevotional.id);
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

  // Navigate to comments
  const handleCommentsPress = () => {
    if (!currentDevotional?.id) return;
    router.push(`/devotionalComments?devotionalId=${currentDevotional.id}`);
  };

  const { background, surface, text, secondary, primary } = colors;

  const renderVideo = () => {
    if (!currentDevotional?.video) return null;

    const { video } = currentDevotional;
    const videoId = video.videoId;

    if (Platform.OS === "web") {
      // For web, we'll use two different embed URLs based on device type
      // Mobile web browsers often block autoplay, so we provide a user-friendly experience
      const isMobile =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        );

      const embedUrl = isMobile
        ? `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&playlist=${videoId}&loop=1`
        : `https://www.youtube.com/embed/${videoId}?autoplay=1&loop=1&mute=1&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&playlist=${videoId}`;

      return (
        <View style={styles.videoContainer}>
          <iframe
            src={embedUrl}
            style={{
              width: "100%",
              height: 200,
              border: "none",
              borderRadius: 12,
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            title="Devotional Video"
          />
          {isMobile && (
            <View style={styles.videoOverlay}>
              <Text style={styles.videoHint}>Tap to play devotional video</Text>
            </View>
          )}
        </View>
      );
    } else {
      // Use WebView for native mobile with user interaction required
      const embedUrl = `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&playlist=${videoId}&loop=1`;

      return (
        <View style={styles.videoContainer}>
          <WebView
            source={{ uri: embedUrl }}
            style={styles.webView}
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback={true}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
          />
        </View>
      );
    }
  };

  if (isLoading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: secondary }]}>
            Loading today's devotional...
          </Text>
        </View>
      </ThemedView>
    );
  }

  if (currentError || !currentDevotional) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: background }]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <AntDesign name="arrowleft" size={24} color={text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: text }]}>
            Today's Devotional
          </Text>
        </View>

        <View style={styles.errorContainer}>
          <AntDesign name="exclamationcircleo" size={48} color={secondary} />
          <Text style={[styles.errorText, { color: text }]}>
            {currentError || "No devotional available"}
          </Text>
          <Text style={[styles.errorSubtext, { color: secondary }]}>
            Please check back later for today's devotional
          </Text>
        </View>
      </ThemedView>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Today's Devotion",
          headerShown: true,
        }}
      />
      <ThemedView style={[styles.container, { backgroundColor: background }]}>
        {/* Header */}
        <View style={styles.header}>
          {/* <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <AntDesign name="arrowleft" size={24} color={text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: text }]}>
            {currentDevotional.specialDay || "Today's Devotional"}
          </Text> */}
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Date and Special Day */}
          <View style={styles.dateContainer}>
            <Text style={[styles.dateText, { color: secondary }]}>
              {new Date(currentDevotional.date).toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
            {currentDevotional.specialDay && (
              <View
                style={[styles.specialDayBadge, { backgroundColor: primary }]}
              >
                <Text style={styles.specialDayText}>
                  {currentDevotional.specialDay}
                </Text>
              </View>
            )}
          </View>

          {/* Main Content Card */}
          <View style={[styles.contentCard, { backgroundColor: surface }]}>
            {/* Title */}
            <Text style={[styles.title, { color: text }]}>
              {currentDevotional.title}
            </Text>

            {/* Daily Theme */}
            {currentDevotional.dailyTheme && (
              <Text style={[styles.theme, { color: secondary }]}>
                {currentDevotional.dailyTheme}
              </Text>
            )}

            {/* Opening Prayer */}
            {currentDevotional.openingPrayer && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionTitle, { color: primary }]}>
                  Opening Prayer
                </Text>
                <View
                  style={[
                    styles.prayerContainer,
                    { backgroundColor: background },
                  ]}
                >
                  <Text style={[styles.prayerText, { color: text }]}>
                    {currentDevotional.openingPrayer}
                  </Text>
                </View>
              </View>
            )}

            {/* Anchor Verse */}
            {verseContent && verseContent.verse_text && (
              <View style={styles.verseContainer}>
                <Text style={[styles.verseText, { color: text }]}>
                  "{verseContent.verse_text}"
                </Text>
                <Text style={[styles.verseReference, { color: primary }]}>
                  — {verseContent.book_name} {verseContent.chapter}:
                  {verseContent.verse}
                </Text>
              </View>
            )}

            {/* Show anchor verse reference if verse content is still loading */}
            {!verseContent && currentDevotional?.anchorVerse && (
              <View style={styles.verseContainer}>
                <Text style={[styles.verseReference, { color: primary }]}>
                  {currentDevotional.anchorVerse}
                  {verseLoading && (
                    <Text style={{ color: secondary }}>
                      {" "}
                      (Loading verse...)
                    </Text>
                  )}
                  {verseError && (
                    <Text style={{ color: secondary }}>
                      {" "}
                      (Unable to load verse text)
                    </Text>
                  )}
                </Text>
              </View>
            )}

            {/* Devotional Content */}
            <Text style={[styles.devotionalContent, { color: text }]}>
              {currentDevotional.devotionalText}
            </Text>

            {/* Reflection Questions */}
            {currentDevotional.reflectionQuestions &&
              currentDevotional.reflectionQuestions.length > 0 && (
                <View style={styles.sectionContainer}>
                  <Text style={[styles.sectionTitle, { color: primary }]}>
                    Reflect & Consider
                  </Text>
                  {currentDevotional.reflectionQuestions.map(
                    (question, index) => (
                      <View key={index} style={styles.questionContainer}>
                        <Text style={[styles.questionText, { color: text }]}>
                          • {question}
                        </Text>
                      </View>
                    )
                  )}
                </View>
              )}

            {/* Action Step */}
            {currentDevotional.actionStep && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionTitle, { color: primary }]}>
                  Today's Action
                </Text>
                <View
                  style={[
                    styles.actionStepContainer,
                    { backgroundColor: background },
                  ]}
                >
                  <Text style={[styles.actionStepText, { color: text }]}>
                    {currentDevotional.actionStep}
                  </Text>
                </View>
              </View>
            )}

            {/* Prayer Points */}
            {currentDevotional.prayerPoints &&
              currentDevotional.prayerPoints.length > 0 && (
                <View style={styles.sectionContainer}>
                  <Text style={[styles.sectionTitle, { color: primary }]}>
                    Prayer Focus
                  </Text>
                  {currentDevotional.prayerPoints.map((point, index) => (
                    <View key={index} style={styles.prayerPointContainer}>
                      <Text style={[styles.prayerPointText, { color: text }]}>
                        🙏🏽 {point}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

            {/* Closing Prayer */}
            {currentDevotional.closingPrayer && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionTitle, { color: primary }]}>
                  Closing Prayer
                </Text>
                <View
                  style={[
                    styles.prayerContainer,
                    { backgroundColor: background },
                  ]}
                >
                  <Text style={[styles.prayerText, { color: text }]}>
                    {currentDevotional.closingPrayer}
                  </Text>
                </View>
              </View>
            )}

            {/* Next Suggested Reading */}
            {currentDevotional.nextSuggestedReading &&
              currentDevotional.nextSuggestedReading.length > 0 && (
                <View style={styles.sectionContainer}>
                  <Text style={[styles.sectionTitle, { color: primary }]}>
                    Continue Reading
                  </Text>
                  <View style={styles.suggestedReadingContainer}>
                    {currentDevotional.nextSuggestedReading.map(
                      (reading, index) => (
                        <Text
                          key={index}
                          style={[
                            styles.suggestedReadingText,
                            { color: secondary },
                          ]}
                        >
                          📖 {reading}
                        </Text>
                      )
                    )}
                  </View>
                </View>
              )}

            {/* Video */}
            {renderVideo()}

            {/* Reading Time */}
            {currentDevotional.estimatedReadingTime && (
              <View style={styles.readingTimeContainer}>
                <AntDesign name="clockcircleo" size={14} color={secondary} />
                <Text style={[styles.readingTime, { color: secondary }]}>
                  {currentDevotional.estimatedReadingTime} min read
                </Text>
              </View>
            )}

            {/* Interactions Bar */}
            <View style={styles.interactionsBar}>
              <View style={styles.interactionsLeft}>
                {/* Like Button */}
                <TouchableOpacity
                  style={styles.interactionButton}
                  onPress={handleLike}
                  disabled={interactionsLoading}
                >
                  <MaterialIcons
                    name={liked ? "favorite" : "favorite-border"}
                    size={22}
                    color={liked ? "#FF6B6B" : secondary}
                  />
                  {interactionsLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={secondary}
                      style={{ marginLeft: 6 }}
                    />
                  ) : (
                    <Text style={[styles.interactionCount, { color: text }]}>
                      {likesCount}
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Comments Button */}
                <TouchableOpacity
                  style={styles.interactionButton}
                  onPress={handleCommentsPress}
                  disabled={interactionsLoading}
                >
                  <MaterialIcons
                    name="chat-bubble-outline"
                    size={22}
                    color={secondary}
                  />
                  {interactionsLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={secondary}
                      style={{ marginLeft: 6 }}
                    />
                  ) : (
                    <Text style={[styles.interactionCount, { color: text }]}>
                      {commentsCount}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Share Button */}
              <TouchableOpacity
                style={styles.interactionButton}
                onPress={handleShare}
              >
                <MaterialIcons name="share" size={22} color={primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Action Card */}
          <View style={[styles.actionCard, { backgroundColor: surface }]}>
            <Text style={[styles.actionTitle, { color: text }]}>
              Continue Your Journey
            </Text>

            {/* Mark as Complete Button */}
            <TouchableOpacity
              style={[
                styles.actionButton,
                {
                  backgroundColor: isCompleted ? "#4CAF50" : primary,
                  opacity: completionLoading ? 0.7 : 1,
                },
              ]}
              onPress={handleMarkComplete}
              disabled={completionLoading || isCompleted}
            >
              {completionLoading ? (
                <View style={styles.buttonContent}>
                  <ActivityIndicator size="small" color="white" />
                  <Text style={[styles.actionButtonText, { marginLeft: 8 }]}>
                    Marking Complete...
                  </Text>
                </View>
              ) : (
                <View style={styles.buttonContent}>
                  <MaterialIcons
                    name={isCompleted ? "check-circle" : "check"}
                    size={20}
                    color="white"
                  />
                  <Text style={[styles.actionButtonText, { marginLeft: 8 }]}>
                    {isCompleted ? "Completed! ✓" : "Mark as Complete"}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: primary }]}
              onPress={() => router.push("/personalizedDevotion")}
            >
              <Text style={styles.actionButtonText}>
                Get Personal Devotional
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryActionButton, { borderColor: primary }]}
              onPress={() => router.push("/chat")}
            >
              <Text style={[styles.secondaryActionText, { color: primary }]}>
                Chat with AI
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: "500",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 16,
  },
  errorText: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  errorSubtext: {
    fontSize: 14,
    textAlign: "center",
    opacity: 0.8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 16,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  dateContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  dateText: {
    fontSize: 16,
    fontWeight: "500",
  },
  specialDayBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  specialDayText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  contentCard: {
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
    lineHeight: 32,
  },
  theme: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 16,
    opacity: 0.8,
  },
  verseContainer: {
    marginBottom: 20,
    paddingLeft: 16,
    borderLeftWidth: 3,
    borderLeftColor: "#ddd",
  },
  verseText: {
    fontSize: 18,
    fontWeight: "400",
    fontStyle: "italic",
    lineHeight: 26,
    marginBottom: 8,
  },
  verseReference: {
    fontSize: 14,
    fontWeight: "600",
  },
  devotionalContent: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400",
    marginBottom: 20,
  },
  videoContainer: {
    marginBottom: 20,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#000",
    position: "relative",
  },
  webView: {
    height: 200,
    borderRadius: 12,
    backgroundColor: "transparent",
  },
  readingTimeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    justifyContent: "center",
  },
  readingTime: {
    fontSize: 12,
    fontWeight: "500",
  },
  actionCard: {
    borderRadius: 18,
    padding: 20,
    marginBottom: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  actionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
    textAlign: "center",
  },
  actionButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginBottom: 12,
  },
  actionButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryActionButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
  },
  secondaryActionText: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  interactionsBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 16,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },
  interactionsLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
  },
  interactionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  interactionCount: {
    fontSize: 14,
    fontWeight: "500",
  },
  // New devotional component styles
  sectionContainer: {
    marginTop: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  questionContainer: {
    marginBottom: 8,
  },
  questionText: {
    fontSize: 16,
    lineHeight: 24,
    marginLeft: 8,
  },
  actionStepContainer: {
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#4CAF50",
  },
  actionStepText: {
    fontSize: 16,
    lineHeight: 24,
    fontStyle: "italic",
  },
  prayerPointContainer: {
    marginBottom: 8,
  },
  prayerPointText: {
    fontSize: 16,
    lineHeight: 24,
    marginLeft: 8,
  },
  prayerContainer: {
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#2196F3",
  },
  prayerText: {
    fontSize: 16,
    lineHeight: 24,
    fontStyle: "italic",
  },
  suggestedReadingContainer: {
    gap: 8,
  },
  suggestedReadingText: {
    fontSize: 16,
    lineHeight: 24,
    marginLeft: 8,
  },
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    borderRadius: 12,
    pointerEvents: "none",
  },
  videoHint: {
    color: "white",
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
    paddingHorizontal: 20,
  },
});
