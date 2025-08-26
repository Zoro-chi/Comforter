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
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  usePersonalizedDevotion,
  PersonalizedDevotionalRequest,
  PersonalizedDevotionalResponse,
} from "@/hooks/usePersonalizedDevotion";
import { useFontSize } from "@/hooks/useUserPreferences";
import { useTheme } from "@/contexts/ThemeContext";
import { Colors } from "@/constants/Colors";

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
    clearError,
  } = usePersonalizedDevotion();

  const { fontSizeValue } = useFontSize();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [currentDevotional, setCurrentDevotional] =
    useState<PersonalizedDevotionalResponse | null>(null);

  useEffect(() => {
    if (todaysDevotional) {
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { fontSize: fontSizeValue + 2 }]}>
          Personal Devotion
        </Text>
        {/* <TouchableOpacity
          style={styles.refreshButton}
          onPress={handleRefresh}
          disabled={refreshing}
        >
          <Ionicons
            name="refresh"
            size={24}
            color={refreshing ? colors.tabIconDefault : colors.text}
          />
        </TouchableOpacity> */}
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
                  style={[styles.anchorVerse, { fontSize: fontSizeValue + 1 }]}
                >
                  {currentDevotional.anchor_verse}
                </Text>
              </View>
            )}

            {/* Daily Theme */}
            {currentDevotional.daily_theme && (
              <View style={styles.themeContainer}>
                <Text style={[styles.dailyTheme, { fontSize: fontSizeValue }]}>
                  {currentDevotional.daily_theme}
                </Text>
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
                  style={[styles.sectionTitle, { fontSize: fontSizeValue + 1 }]}
                >
                  Opening Prayer
                </Text>
                <Text style={[styles.sectionText, { fontSize: fontSizeValue }]}>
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
                  style={[styles.sectionTitle, { fontSize: fontSizeValue + 1 }]}
                >
                  Today's Action Step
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
                  style={[styles.sectionTitle, { fontSize: fontSizeValue + 1 }]}
                >
                  Closing Prayer
                </Text>
                <Text style={[styles.sectionText, { fontSize: fontSizeValue }]}>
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
            <Text style={[styles.emptyTitle, { fontSize: fontSizeValue + 2 }]}>
              Your Daily Devotional
            </Text>
            <Text style={[styles.emptyText, { fontSize: fontSizeValue }]}>
              Your personalized daily devotional will appear here. Pull down to
              refresh if you don't see today's devotion.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (colors: any) =>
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
  });

export default PersonalizedDevotionalScreen;
