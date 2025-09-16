import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  SafeAreaView,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Image,
  Dimensions,
  Platform,
  Modal,
} from "react-native";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import {
  usePersonalizedDevotion,
  PersonalizedDevotionalRequest,
  PersonalizedDevotionalResponse,
} from "@/hooks/usePersonalizedDevotion";
import { useFontSize } from "@/hooks/useUserPreferences";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { Stack } from "expo-router";

interface PersonalizedDevotionalScreenProps {
  navigation: any;
}

const PersonalizedDevotionalScreen: React.FC<
  PersonalizedDevotionalScreenProps
> = ({ navigation }) => {
  const {
    isLoading,
    error,
    todaysDevotional,
    getTodaysDevotional,
    regenerateDevotional,
    clearError,
  } = usePersonalizedDevotion();

  const { fontSizeValue } = useFontSize();
  const { colors } = useTheme();
  const { user, firebaseUser, isLoading: authLoading } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [currentDevotional, setCurrentDevotional] =
    useState<PersonalizedDevotionalResponse | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);

  // Get screen dimensions and determine if it's desktop/laptop
  const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
  const isDesktop = Platform.OS === "web" && screenWidth > 768;

  // Function to convert YouTube URL to embed URL
  const getYouTubeEmbedUrl = (url: string) => {
    const videoId = url.match(
      /(?:youtu\.be\/|youtube\.com\/watch\?v=|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([^&\n?#]+)/
    );
    return videoId
      ? `https://www.youtube.com/embed/${videoId[1]}?autoplay=1&rel=0&modestbranding=1`
      : url;
  };

  // Cross-platform video opening function
  const openVideo = (videoUrl: string) => {
    if (Platform.OS === "web") {
      // For web, open in a new tab/window
      window.open(videoUrl, "_blank");
    } else {
      // For mobile, use Linking to open in YouTube app or browser
      Linking.openURL(videoUrl).catch((err) =>
        console.error("Couldn't load video", err)
      );
    }
  };

  useEffect(() => {
    if (todaysDevotional) {
      console.log(
        "Received devotional data:",
        JSON.stringify(todaysDevotional, null, 2)
      );
      console.log("Video data:", todaysDevotional.video);
      setCurrentDevotional(todaysDevotional);
    }
  }, [todaysDevotional]);

  const handleRefresh = async () => {
    setRefreshing(true);
    clearError();
    try {
      const devotional = await getTodaysDevotional();
      setCurrentDevotional(devotional);
    } catch (err) {
      console.error("Failed to refresh devotional:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleRegenerate = async () => {
    Alert.alert(
      "Generate Fresh Content",
      "This will create a completely new personalized devotional for today. Your current devotional will be replaced. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Generate New",
          style: "default",
          onPress: async () => {
            try {
              const devotional = await regenerateDevotional();
              setCurrentDevotional(devotional);
            } catch (err) {
              console.error("Failed to regenerate devotional:", err);
            }
          },
        },
      ]
    );
  };

  if (isLoading && !currentDevotional) {
    const loadingStyles = getStyles(colors);
    return (
      <View
        style={[
          loadingStyles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text
          style={[
            {
              fontSize: fontSizeValue,
              marginTop: 16,
              color: colors.text,
            },
          ]}
        >
          Generating your personalized devotional...
        </Text>
      </View>
    );
  }

  const styles = getStyles(colors);

  // Show loading while authentication is being checked
  if (authLoading) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Personalized Devotion",
            headerShown: true,
          }}
        />
        <SafeAreaView style={styles.container}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.text }]}>
              Checking authentication...
            </Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  // Show authentication required message if user is not signed in
  if (!user || !firebaseUser) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Personalized Devotion",
            headerShown: true,
          }}
        />
        <SafeAreaView style={styles.container}>
          <View style={styles.authRequiredContainer}>
            <Ionicons
              name="person-circle-outline"
              size={64}
              color={colors.tabIconDefault}
            />
            <Text style={[styles.authRequiredTitle, { color: colors.text }]}>
              Sign In Required
            </Text>
            <Text
              style={[styles.authRequiredText, { color: colors.secondaryText }]}
            >
              Please sign in to access your personalized devotions
            </Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Personalized Devotion",
          headerShown: true,
        }}
      />
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          {/* <Text style={[styles.headerTitle, { fontSize: fontSizeValue + 2 }]}>
            Personal Devotion
          </Text> */}
          {/* <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={handleRefresh}
            disabled={refreshing || isLoading}
          >
            <Ionicons
              name="refresh"
              size={20}
              color={
                refreshing || isLoading ? colors.tabIconDefault : colors.text
              }
            />
          </TouchableOpacity>
          {currentDevotional && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={handleRegenerate}
              disabled={isLoading}
            >
              <Ionicons
                name="sparkles"
                size={20}
                color={isLoading ? colors.tabIconDefault : colors.primary}
              />
            </TouchableOpacity>
          )}
        </View> */}
        </View>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { fontSize: fontSizeValue - 1 }]}>
              {error}
            </Text>
            <TouchableOpacity onPress={clearError}>
              <Ionicons name="close" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>
        )}

        <ScrollView
          style={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        >
          {/* Daily Devotion Info */}
          <View style={styles.infoSection}>
            <Text style={[styles.infoTitle, { fontSize: fontSizeValue + 1 }]}>
              Your Daily Devotion
            </Text>
            <Text style={[styles.infoText, { fontSize: fontSizeValue - 1 }]}>
              Receive a personalized devotional each day, tailored to your
              spiritual preferences and current journey.
            </Text>
          </View>

          {/* Devotional Content */}
          {currentDevotional && (
            <View style={styles.devotionalContainer}>
              {/* Title */}
              <Text style={[styles.title, { fontSize: fontSizeValue + 4 }]}>
                {currentDevotional.title}
              </Text>

              {/* Anchor Verse */}
              {currentDevotional.anchor_verse && (
                <View style={styles.anchorVerseContainer}>
                  <Text
                    style={[
                      styles.anchorVerse,
                      { fontSize: fontSizeValue + 1 },
                    ]}
                  >
                    {currentDevotional.anchor_verse}
                  </Text>
                </View>
              )}

              {/* Daily Theme */}
              {currentDevotional.daily_theme && (
                <View style={styles.themeContainer}>
                  <Text
                    style={[styles.dailyTheme, { fontSize: fontSizeValue }]}
                  >
                    {currentDevotional.daily_theme}
                  </Text>
                </View>
              )}

              {/* Video Section */}
              {currentDevotional.video && (
                <View style={styles.videoContainer}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontSize: fontSizeValue + 1 },
                    ]}
                  >
                    Recommended Video
                  </Text>

                  {!isVideoPlaying ? (
                    // Video Thumbnail - Tap to play
                    <TouchableOpacity
                      style={[
                        styles.videoThumbnailContainer,
                        isDesktop && styles.videoThumbnailContainerDesktop,
                      ]}
                      onPress={() => {
                        // For all platforms, show embedded player
                        setIsVideoPlaying(true);
                      }}
                    >
                      {currentDevotional.video.thumbnail && (
                        <Image
                          source={{ uri: currentDevotional.video.thumbnail }}
                          style={[
                            styles.videoThumbnail,
                            isDesktop && styles.videoThumbnailDesktop,
                          ]}
                          resizeMode="cover"
                        />
                      )}
                      <View style={styles.playButtonOverlay}>
                        <Ionicons name="play" size={40} color="white" />
                      </View>
                      <View style={styles.videoInfo}>
                        <Text
                          style={[
                            styles.videoTitle,
                            { fontSize: fontSizeValue },
                          ]}
                        >
                          {currentDevotional.video.title}
                        </Text>
                        {currentDevotional.video.channelTitle && (
                          <View style={styles.videoCitation}>
                            {currentDevotional.video.channelThumbnail && (
                              <Image
                                source={{
                                  uri: currentDevotional.video.channelThumbnail,
                                }}
                                style={styles.channelThumbnail}
                                resizeMode="cover"
                              />
                            )}
                            <Text
                              style={[
                                styles.videoChannel,
                                { fontSize: fontSizeValue - 2 },
                              ]}
                            >
                              {currentDevotional.video.channelTitle}
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  ) : (
                    // Embedded Video Player
                    <View
                      style={[
                        styles.videoPlayerContainer,
                        isDesktop && styles.videoPlayerContainerDesktop,
                      ]}
                    >
                      <View style={styles.videoPlayerHeader}>
                        <Text
                          style={[
                            styles.videoPlayerTitle,
                            { fontSize: fontSizeValue },
                          ]}
                          numberOfLines={1}
                        >
                          {currentDevotional.video.title}
                        </Text>
                        <TouchableOpacity
                          style={styles.closeButton}
                          onPress={() => setIsVideoPlaying(false)}
                        >
                          <Ionicons
                            name="close"
                            size={24}
                            color={colors.text}
                          />
                        </TouchableOpacity>
                      </View>
                      {Platform.OS === "web" ? (
                        // For web platform, use iframe for embedded playback
                        <iframe
                          src={getYouTubeEmbedUrl(currentDevotional.video.url)}
                          style={{
                            width: "100%",
                            height: isDesktop ? 400 : 250,
                            border: "none",
                            borderRadius: 8,
                          }}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          title={currentDevotional.video.title}
                        />
                      ) : (
                        // For mobile platforms, use WebView
                        <WebView
                          source={{
                            uri: getYouTubeEmbedUrl(
                              currentDevotional.video.url
                            ),
                          }}
                          style={[
                            styles.webView,
                            isDesktop && styles.webViewDesktop,
                          ]}
                          allowsFullscreenVideo={true}
                          javaScriptEnabled={true}
                          domStorageEnabled={true}
                          startInLoadingState={true}
                          renderLoading={() => (
                            <View style={styles.videoLoading}>
                              <ActivityIndicator
                                size="large"
                                color={colors.primary}
                              />
                              <Text
                                style={[
                                  styles.loadingText,
                                  { fontSize: fontSizeValue },
                                ]}
                              >
                                Loading video...
                              </Text>
                            </View>
                          )}
                        />
                      )}
                    </View>
                  )}
                </View>
              )}

              {/* Scripture References */}
              {/* {currentDevotional.scripture_references && (
              <View style={styles.scriptureContainer}>
                <Text
                  style={[styles.sectionTitle, { fontSize: fontSizeValue + 1 }]}
                >
                  Scripture References
                </Text>
                {currentDevotional.scripture_references.map((ref, index) => (
                  <Text
                    key={index}
                    style={[styles.scriptureRef, { fontSize: fontSizeValue }]}
                  >
                    • {ref}
                  </Text>
                ))}
              </View>
            )} */}

              {/* Opening Prayer */}
              {currentDevotional.opening_prayer && (
                <View style={styles.section}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontSize: fontSizeValue + 1 },
                    ]}
                  >
                    Opening Prayer
                  </Text>
                  <Text
                    style={[styles.sectionText, { fontSize: fontSizeValue }]}
                  >
                    {currentDevotional.opening_prayer}
                  </Text>
                </View>
              )}

              {/* Devotional Text */}
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { fontSize: fontSizeValue + 1 }]}
                >
                  Devotional
                </Text>
                <Text
                  style={[styles.devotionalText, { fontSize: fontSizeValue }]}
                >
                  {currentDevotional.devotional_text}
                </Text>
              </View>

              {/* Reflection Questions */}
              {currentDevotional.reflection_questions &&
                currentDevotional.reflection_questions.length > 0 && (
                  <View style={styles.section}>
                    <Text
                      style={[
                        styles.sectionTitle,
                        { fontSize: fontSizeValue + 1 },
                      ]}
                    >
                      Reflection Questions
                    </Text>
                    {currentDevotional.reflection_questions.map(
                      (question, index) => (
                        <Text
                          key={index}
                          style={[styles.listItem, { fontSize: fontSizeValue }]}
                        >
                          {index + 1}. {question}
                        </Text>
                      )
                    )}
                  </View>
                )}

              {/* Action Step */}
              {currentDevotional.action_step && (
                <View style={styles.actionStepContainer}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontSize: fontSizeValue + 1 },
                    ]}
                  >
                    Today&apos;s Action Step
                  </Text>
                  <Text
                    style={[styles.actionStepText, { fontSize: fontSizeValue }]}
                  >
                    {currentDevotional.action_step}
                  </Text>
                </View>
              )}

              {/* Prayer Points */}
              {currentDevotional.prayer_points &&
                currentDevotional.prayer_points.length > 0 && (
                  <View style={styles.section}>
                    <Text
                      style={[
                        styles.sectionTitle,
                        { fontSize: fontSizeValue + 1 },
                      ]}
                    >
                      Prayer Points
                    </Text>
                    {currentDevotional.prayer_points.map((point, index) => (
                      <Text
                        key={index}
                        style={[styles.listItem, { fontSize: fontSizeValue }]}
                      >
                        • {point}
                      </Text>
                    ))}
                  </View>
                )}

              {/* Closing Prayer */}
              {currentDevotional.closing_prayer && (
                <View style={styles.section}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontSize: fontSizeValue + 1 },
                    ]}
                  >
                    Closing Prayer
                  </Text>
                  <Text
                    style={[styles.sectionText, { fontSize: fontSizeValue }]}
                  >
                    {currentDevotional.closing_prayer}
                  </Text>
                </View>
              )}

              {/* Next Suggested Reading */}
              {currentDevotional.next_suggested_reading &&
                currentDevotional.next_suggested_reading.length > 0 && (
                  <View style={styles.section}>
                    <Text
                      style={[
                        styles.sectionTitle,
                        { fontSize: fontSizeValue + 1 },
                      ]}
                    >
                      Suggested Reading
                    </Text>
                    {currentDevotional.next_suggested_reading.map(
                      (reading, index) => (
                        <Text
                          key={index}
                          style={[styles.listItem, { fontSize: fontSizeValue }]}
                        >
                          • {reading}
                        </Text>
                      )
                    )}
                  </View>
                )}

              {/* End of devotional content */}
            </View>
          )}

          {/* Empty State */}
          {!currentDevotional && !isLoading && (
            <View style={styles.emptyState}>
              <Ionicons
                name="book-outline"
                size={64}
                color={colors.tabIconDefault}
              />
              <Text
                style={[styles.emptyTitle, { fontSize: fontSizeValue + 2 }]}
              >
                Your Daily Devotional
              </Text>
              <Text style={[styles.emptyText, { fontSize: fontSizeValue }]}>
                Your personalized daily devotional will appear here. Pull down
                to refresh if you don&apos;t see today&apos;s devotion.
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
};

const getStyles = (colors: any): any =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: {
      padding: 8,
    },
    headerTitle: {
      fontWeight: "600",
      color: colors.text,
      flex: 1,
      textAlign: "center",
    },
    headerButtons: {
      flexDirection: "row",
      alignItems: "center",
    },
    headerButton: {
      padding: 8,
      marginLeft: 4,
    },
    refreshButton: {
      padding: 8,
    },
    errorContainer: {
      backgroundColor: colors.errorBackground || "#fef2f2",
      borderColor: colors.errorBorder || "#fecaca",
      borderWidth: 1,
      margin: 16,
      padding: 12,
      borderRadius: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    errorText: {
      color: colors.error || "#dc2626",
      flex: 1,
    },
    content: {
      flex: 1,
    },
    infoSection: {
      padding: 16,
      backgroundColor: colors.surface || colors.card,
      marginHorizontal: 16,
      marginTop: 16,
      borderRadius: 12,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    infoTitle: {
      fontWeight: "600",
      color: colors.text,
      marginBottom: 8,
    },
    infoText: {
      color: colors.text,
      lineHeight: 20,
      opacity: 0.8,
    },
    devotionalContainer: {
      padding: 16,
    },
    title: {
      fontWeight: "bold",
      color: colors.text,
      textAlign: "center",
      marginBottom: 16,
    },
    anchorVerseContainer: {
      backgroundColor: colors.surface || colors.card,
      padding: 16,
      borderRadius: 12,
      marginBottom: 16,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    anchorVerse: {
      color: colors.primary,
      fontWeight: "600",
      textAlign: "center",
      fontStyle: "italic",
      lineHeight: 24,
    },
    themeContainer: {
      padding: 12,
      marginBottom: 16,
      backgroundColor: colors.background,
      borderRadius: 8,
    },
    dailyTheme: {
      color: colors.text,
      textAlign: "center",
      fontWeight: "500",
      opacity: 0.8,
      lineHeight: 22,
    },
    scriptureContainer: {
      backgroundColor: colors.surface || colors.card,
      padding: 16,
      borderRadius: 8,
      marginBottom: 16,
    },
    sectionTitle: {
      fontWeight: "600",
      color: colors.text,
      marginBottom: 8,
    },
    scriptureRef: {
      color: colors.primary,
      fontWeight: "500",
      marginBottom: 4,
    },
    section: {
      marginBottom: 20,
    },
    sectionText: {
      color: colors.text,
      lineHeight: 24,
    },
    devotionalText: {
      color: colors.text,
      lineHeight: 26,
    },
    listItem: {
      color: colors.text,
      marginBottom: 8,
      lineHeight: 22,
    },
    actionStepContainer: {
      backgroundColor: colors.primary + "15", // 15% opacity
      padding: 16,
      borderRadius: 12,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.primary + "30", // 30% opacity
    },
    actionStepText: {
      color: colors.text,
      fontWeight: "500",
      lineHeight: 24,
      textAlign: "center",
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      padding: 32,
      minHeight: 400,
    },
    emptyTitle: {
      fontWeight: "bold",
      color: colors.text,
      marginTop: 16,
      marginBottom: 8,
      textAlign: "center",
    },
    emptyText: {
      color: colors.tabIconDefault,
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 24,
    },
    videoContainer: {
      marginBottom: 20,
    },
    videoThumbnailContainer: {
      position: "relative",
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: colors.surface || colors.card,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    videoThumbnailContainerDesktop: {
      alignSelf: "center",
      width: "60%",
      maxWidth: 500,
    },
    videoThumbnail: {
      width: "100%",
      height: 200,
      backgroundColor: colors.surface || colors.card,
    },
    videoThumbnailDesktop: {
      height: 300, // More height for desktop
    },
    playButtonOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0, 0, 0, 0.3)",
    },
    videoInfo: {
      padding: 12,
    },
    videoTitle: {
      color: colors.text,
      fontWeight: "600",
      lineHeight: 20,
      marginBottom: 4,
    },
    videoChannel: {
      color: colors.tabIconDefault,
      fontWeight: "400",
    },
    videoCitation: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
    },
    channelThumbnail: {
      width: 20,
      height: 20,
      borderRadius: 10,
      marginRight: 6,
      backgroundColor: colors.surface || colors.card,
    },
    videoPlayerContainer: {
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: colors.surface || colors.card,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    videoPlayerContainerDesktop: {
      alignSelf: "center",
      width: "60%",
      maxWidth: 500,
    },
    videoPlayerHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    videoPlayerTitle: {
      color: colors.text,
      fontWeight: "600",
      flex: 1,
      marginRight: 8,
    },
    closeButton: {
      padding: 4,
    },
    webView: {
      width: "100%",
      height: 250,
    },
    webViewDesktop: {
      height: 400,
    },
    videoLoading: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.surface || colors.card,
    },
    loadingText: {
      color: colors.text,
      marginTop: 8,
      textAlign: "center",
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    authRequiredContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    authRequiredTitle: {
      fontSize: 24,
      fontWeight: "600",
      marginTop: 16,
      marginBottom: 8,
    },
    authRequiredText: {
      fontSize: 16,
      textAlign: "center",
      lineHeight: 24,
    },
  });

export default PersonalizedDevotionalScreen;
