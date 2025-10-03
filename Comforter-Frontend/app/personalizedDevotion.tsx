import { EnhancedSEO } from "@/components/EnhancedSEO";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  PersonalizedDevotionalResponse,
  usePersonalizedDevotion,
} from "@/hooks/usePersonalizedDevotion";
import { extractVideoId, formatYouTubeEmbedUrl } from "@/utils/youtubeSearch";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import WebView from "react-native-webview";

export default function PersonalizedDevotionalScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user, firebaseUser, isLoading: authLoading } = useAuth();

  const handleBackPress = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // If there's no history to go back to (e.g., direct navigation or refresh),
      // navigate to the main screen
      router.push("/(tabs)");
    }
  };
  const {
    isLoading,
    error,
    todaysDevotional,
    getTodaysDevotional,
    regenerateDevotional,
    generateDevotionalWithLength,
    clearError,
  } = usePersonalizedDevotion();

  const [refreshing, setRefreshing] = useState(false);
  const [currentDevotional, setCurrentDevotional] =
    useState<PersonalizedDevotionalResponse | null>(null);
  const [selectedLength, setSelectedLength] = useState<
    "short" | "medium" | "long" | "extended"
  >("long");

  useEffect(() => {
    if (todaysDevotional) {
      setCurrentDevotional(todaysDevotional);
    }
  }, [todaysDevotional]);

  const handleRefresh = async () => {
    setRefreshing(true);
    clearError();
    try {
      const devotional = await getTodaysDevotional(true); // Force refresh to bypass cache
      setCurrentDevotional(devotional);
    } catch (err) {
      console.error("Failed to refresh devotional:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleRegenerate = async () => {
    try {
      const devotional = await regenerateDevotional();
      setCurrentDevotional(devotional);
    } catch (err) {
      console.error("Failed to regenerate devotional:", err);
    }
  };

  const handleGenerateWithLength = async () => {
    try {
      const devotional = await generateDevotionalWithLength(selectedLength);
      setCurrentDevotional(devotional);
    } catch (err) {
      console.error("Failed to generate devotional with length:", err);
    }
  };

  const handleShare = async () => {
    if (!currentDevotional) return;

    const shareContent = {
      title: "Personal Devotion",
      message: `${currentDevotional.title || "Personal Devotion"}\n\n${
        currentDevotional.devotional_text || ""
      }\n\nFrom Comforter App`,
      url:
        Platform.OS === "web"
          ? `${window.location.origin}/personalizedDevotion`
          : undefined,
    };

    try {
      if (Platform.OS === "web") {
        if (navigator.share) {
          await navigator.share(shareContent);
        } else {
          await Share.share({
            message: shareContent.message,
            url: shareContent.url,
          });
        }
      } else {
        await Share.share({
          message: shareContent.message,
        });
      }
    } catch (error) {
      console.error("Error sharing devotion:", error);
    }
  };

  const renderVideo = () => {
    if (!currentDevotional?.video) return null;

    const { video } = currentDevotional;

    // Debug log to check video data
    console.log("🎥 Video data received:", {
      videoId: video.videoId,
      url: video.url,
      title: video.title,
      hasVideoId: !!video.videoId,
      hasUrl: !!video.url,
    });

    // Use videoId directly from the backend response, fallback to extracting from URL
    const videoId = video.videoId || extractVideoId(video.url);

    if (!videoId) {
      console.warn("❌ No valid video ID found for video:", video);
      return null;
    }

    console.log("✅ Using video ID:", videoId);

    if (Platform.OS === "web") {
      // Web - use iframe with proper embed URL for interaction
      const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&controls=1&rel=0&modestbranding=1&playsinline=1&origin=${
        typeof window !== "undefined" ? window.location.origin : ""
      }`;

      console.log("🌐 Web embed URL:", embedUrl);

      return (
        <View style={styles.videoContainer}>
          <Text style={[styles.videoLabel, { color: colors.primary }]}>
            Related Video:
          </Text>
          <iframe
            src={embedUrl}
            style={{
              width: "100%",
              height: 200,
              border: "none",
              borderRadius: 12,
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="eager"
            title={video.title}
            frameBorder="0"
          />
          {video.title && (
            <Text style={[styles.videoTitle, { color: colors.text }]}>
              {video.title}
            </Text>
          )}
        </View>
      );
    } else {
      // Native mobile - WebView with YouTube embed
      const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?controls=1&rel=0&playsinline=1`;

      console.log("📱 Mobile embed URL:", embedUrl);

      return (
        <View style={styles.videoContainer}>
          <Text style={[styles.videoLabel, { color: colors.primary }]}>
            Related Video:
          </Text>
          <WebView
            source={{ uri: embedUrl }}
            style={styles.webView}
            allowsFullscreenVideo={true}
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            bounces={false}
            scrollEnabled={false}
            userAgent="Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1"
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              console.error("❌ WebView Error:", nativeEvent);
            }}
            onLoad={() => {
              console.log("✅ WebView loaded successfully");
            }}
            onLoadEnd={() => {
              console.log("✅ WebView finished loading");
            }}
          />
          {video.title && (
            <Text style={[styles.videoTitle, { color: colors.text }]}>
              {video.title}
            </Text>
          )}
          <TouchableOpacity
            style={[
              styles.watchOnYouTubeButton,
              { backgroundColor: colors.primary },
            ]}
            onPress={() => {
              const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
              if (Platform.OS === "web") {
                window.open(youtubeUrl, "_blank");
              } else {
                Linking.openURL(youtubeUrl).catch((err) => {
                  console.error("Failed to open YouTube URL:", err);
                });
              }
            }}
          >
            <Text style={styles.watchOnYouTubeText}>Watch on YouTube</Text>
          </TouchableOpacity>
        </View>
      );
    }
  };

  if (authLoading) {
    return (
      <>
        <EnhancedSEO
          title="Personal Devotion - Comforter App"
          description="Get your personalized daily devotional with AI-powered spiritual guidance tailored to your faith journey."
          keywords="personal devotion, AI devotional, personalized bible study, christian devotional, spiritual guidance"
        />
        <SafeAreaView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity
              onPress={handleBackPress}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              Personal Devotion
            </Text>
            <View style={styles.headerButtonPlaceholder} />
          </View>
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

  if (!user || !firebaseUser) {
    return (
      <>
        <EnhancedSEO
          title="Personal Devotion - Comforter App"
          description="Get your personalized daily devotional with AI-powered spiritual guidance tailored to your faith journey."
          keywords="personal devotion, AI devotional, personalized bible study, christian devotional, spiritual guidance"
        />
        <SafeAreaView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity
              onPress={handleBackPress}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              Personal Devotion
            </Text>
            <View style={styles.headerButtonPlaceholder} />
          </View>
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
      <EnhancedSEO
        title="Personal Devotion - Comforter App"
        description="Get your personalized daily devotional with AI-powered spiritual guidance tailored to your faith journey."
        keywords="personal devotion, AI devotional, personalized bible study, christian devotional, spiritual guidance"
      />
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Personal Devotion
          </Text>
          <TouchableOpacity
            onPress={handleRefresh}
            style={styles.refreshButton}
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
        </View>

        {/* Content */}
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {error && (
            <View
              style={[
                styles.errorContainer,
                { backgroundColor: colors.surface },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.text }]}>
                {error}
              </Text>
              <TouchableOpacity
                onPress={clearError}
                style={styles.errorCloseButton}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
          )}

          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.text }]}>
                Loading your personal devotion...
              </Text>
            </View>
          )}

          {currentDevotional && !isLoading && (
            <View style={styles.devotionalContent}>
              {/* Title */}
              {currentDevotional.title && (
                <Text style={[styles.devotionalTitle, { color: colors.text }]}>
                  {currentDevotional.title}
                </Text>
              )}

              {/* Anchor Verse */}
              {currentDevotional.anchor_verse && (
                <View
                  style={[
                    styles.verseContainer,
                    { backgroundColor: colors.surface },
                  ]}
                >
                  <Text style={[styles.verseLabel, { color: colors.primary }]}>
                    Today&apos;s Verse:
                  </Text>
                  <Text style={[styles.verseText, { color: colors.text }]}>
                    {currentDevotional.anchor_verse}
                  </Text>
                </View>
              )}

              {/* Daily Theme */}
              {currentDevotional.daily_theme && (
                <View
                  style={[
                    styles.themeContainer,
                    { backgroundColor: colors.surface },
                  ]}
                >
                  <Text style={[styles.themeLabel, { color: colors.primary }]}>
                    Theme:
                  </Text>
                  <Text style={[styles.themeText, { color: colors.text }]}>
                    {currentDevotional.daily_theme}
                  </Text>
                </View>
              )}

              {/* YouTube Video */}
              {renderVideo()}

              {/* Content */}
              {currentDevotional.devotional_text && (
                <Text
                  style={[styles.devotionalContentText, { color: colors.text }]}
                >
                  {currentDevotional.devotional_text}
                </Text>
              )}

              {/* Length Selector */}
              <View style={styles.lengthSelector}>
                <Text
                  style={[styles.lengthSelectorTitle, { color: colors.text }]}
                >
                  Devotional Length:
                </Text>
                <View style={styles.lengthOptions}>
                  {(["short", "medium", "long", "extended"] as const).map(
                    (length) => (
                      <TouchableOpacity
                        key={length}
                        onPress={() => setSelectedLength(length)}
                        style={[
                          styles.lengthOption,
                          {
                            backgroundColor:
                              selectedLength === length
                                ? colors.primary
                                : colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.lengthOptionText,
                            {
                              color:
                                selectedLength === length
                                  ? "white"
                                  : colors.text,
                            },
                          ]}
                        >
                          {length.charAt(0).toUpperCase() + length.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    )
                  )}
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  onPress={handleGenerateWithLength}
                  style={[
                    styles.actionButton,
                    { backgroundColor: colors.primary },
                  ]}
                  disabled={isLoading}
                >
                  <Ionicons name="create-outline" size={20} color="white" />
                  <Text style={styles.actionButtonText}>
                    {isLoading ? "Generating..." : "Generate"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleRegenerate}
                  style={[
                    styles.actionButton,
                    { backgroundColor: colors.secondary },
                  ]}
                  disabled={isLoading}
                >
                  <Ionicons name="sparkles" size={20} color="white" />
                  <Text style={styles.actionButtonText}>
                    {isLoading ? "Regenerating..." : "Regenerate"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleShare}
                  style={[
                    styles.actionButton,
                    { backgroundColor: colors.tabIconDefault },
                  ]}
                >
                  <Ionicons name="share-outline" size={20} color="white" />
                  <Text style={styles.actionButtonText}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 16,
  },
  headerButtonPlaceholder: {
    width: 40,
  },
  refreshButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  authRequiredContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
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
  errorContainer: {
    margin: 16,
    padding: 16,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  errorCloseButton: {
    padding: 4,
  },
  devotionalContent: {
    padding: 20,
  },
  devotionalTitle: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 20,
    lineHeight: 32,
  },
  verseContainer: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  verseLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  verseText: {
    fontSize: 16,
    lineHeight: 24,
    fontStyle: "italic",
  },
  themeContainer: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  themeLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  themeText: {
    fontSize: 16,
    lineHeight: 24,
  },
  devotionalContentText: {
    fontSize: 17,
    lineHeight: 26,
    marginBottom: 24,
  },
  lengthSelector: {
    marginBottom: 20,
  },
  lengthSelectorTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  lengthOptions: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  lengthOption: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    minWidth: 80,
    alignItems: "center",
  },
  lengthOptionText: {
    fontSize: 14,
    fontWeight: "500",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 8,
    marginTop: 20,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
    minHeight: 44,
  },
  actionButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  videoContainer: {
    marginBottom: 20,
    borderRadius: 12,
    overflow: "hidden",
  },
  videoLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  webView: {
    width: "100%",
    height: 200,
    borderRadius: 12,
  },
  videoTitle: {
    fontSize: 14,
    fontWeight: "500",
    marginTop: 8,
    textAlign: "center",
    opacity: 0.8,
  },
  watchOnYouTubeButton: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  watchOnYouTubeText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
});
