import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  StatusBar,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/contexts/ThemeContext";
import { useOnboarding } from "@/contexts/OnboardingContext";
import { AntDesign, Ionicons } from "@expo/vector-icons";

interface SpiritualPreferencesScreenProps {
  onNext: () => void;
  onBack: () => void;
}

// Spiritual denomination/tradition options
const SPIRITUAL_TRADITIONS = [
  {
    value: "christian",
    label: "Christian",
    icon: "✝️",
    description: "Biblical foundation and Christian teachings",
  },
  {
    value: "catholic",
    label: "Catholic",
    icon: "⛪",
    description: "Catholic traditions and teachings",
  },
  {
    value: "protestant",
    label: "Protestant",
    icon: "📖",
    description: "Protestant denominations and scripture focus",
  },
  {
    value: "orthodox",
    label: "Orthodox",
    icon: "☦️",
    description: "Eastern Orthodox traditions",
  },
  {
    value: "nondenominational",
    label: "Non-denominational",
    icon: "🌍",
    description: "General Christian faith without specific denomination",
  },
  {
    value: "spiritual",
    label: "Spiritual (Non-religious)",
    icon: "✨",
    description: "Spiritual guidance without religious framework",
  },
];

// Scripture translation preferences
const SCRIPTURE_PREFERENCES = [
  {
    value: "asv",
    label: "ASV",
    description: "American Standard Version (older, literal)",
  },
  {
    value: "bsb",
    label: "BSB",
    description: "BSB (modern; similar to ESV/NASB)",
  },
  { value: "kjv", label: "KJV", description: "King James Version" },
  // Optional extras that are similar/nearby:
  {
    value: "esv",
    label: "ESV",
    description: "English Standard Version (modern literal)",
  },
  {
    value: "nasb",
    label: "NASB",
    description: "New American Standard Bible (very literal)",
  },
  {
    value: "niv",
    label: "NIV",
    description: "New International Version (modern, readable)",
  },
];

// Communication style preferences
const COMMUNICATION_STYLES = [
  {
    value: "formal",
    label: "Formal & Traditional",
    icon: "📜",
    description: "Traditional, reverent language",
  },
  {
    value: "conversational",
    label: "Conversational",
    icon: "💬",
    description: "Friendly, everyday language",
  },
  {
    value: "gentle",
    label: "Gentle & Nurturing",
    icon: "🤗",
    description: "Soft, comforting approach",
  },
];

// Spiritual interests
const SPIRITUAL_INTERESTS = [
  { value: "scripture", label: "Scripture Study", icon: "📖" },
  { value: "devotionals", label: "Daily Devotionals", icon: "🕊️" },
  { value: "prayer", label: "Prayer Support", icon: "🙏" },
  { value: "community", label: "Community Connection", icon: "👥" },
  { value: "growth", label: "Personal Growth", icon: "🌱" },
  { value: "comfort", label: "Comfort & Peace", icon: "💙" },
];

export default function SpiritualPreferencesScreen({
  onNext,
  onBack,
}: SpiritualPreferencesScreenProps) {
  const { colors, isDark } = useTheme();
  const { onboardingData, updateSpiritualPreferences, canProceedToNext } =
    useOnboarding();

  // Local state for preferences
  const [selectedTradition, setSelectedTradition] = useState<string>(
    onboardingData.spiritualPreferences.tradition || ""
  );
  const [selectedScripture, setSelectedScripture] = useState<string>(
    onboardingData.spiritualPreferences.scriptureVersion || ""
  );
  const [selectedCommunicationStyle, setSelectedCommunicationStyle] =
    useState<string>(
      onboardingData.spiritualPreferences.communicationStyle || ""
    );
  const [selectedContentFocus, setSelectedContentFocus] = useState<string[]>(
    onboardingData.spiritualPreferences.contentFocus || []
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    onboardingData.spiritualPreferences.interests || []
  );

  // Animation values
  const fadeAnim = useState(new Animated.Value(0))[0];
  const slideAnim = useState(new Animated.Value(30))[0];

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

  // Update context when preferences change
  useEffect(() => {
    updateSpiritualPreferences({
      tradition: selectedTradition || undefined,
      scriptureVersion: selectedScripture || undefined,
      communicationStyle: selectedCommunicationStyle || undefined,
      contentFocus:
        selectedContentFocus.length > 0 ? selectedContentFocus : undefined,
      interests: selectedInterests.length > 0 ? selectedInterests : undefined,
    });
  }, [
    selectedTradition,
    selectedScripture,
    selectedCommunicationStyle,
    selectedContentFocus,
    selectedInterests,
  ]);

  // Toggle selection for multi-select arrays
  const toggleSelection = (
    array: string[],
    value: string,
    setter: (arr: string[]) => void
  ) => {
    if (array.includes(value)) {
      setter(array.filter((item) => item !== value));
    } else {
      setter([...array, value]);
    }
  };

  // Create gradient colors
  const gradientColors = isDark
    ? ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const)
    : ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const);

  const handleNext = () => {
    // This is optional, so we can proceed even without selections
    onNext();
  };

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
                Personalizing Your Spiritual Journey
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                Help us create content that speaks to your heart and faith.
                These preferences guide how we personalize your spiritual
                experience.
              </Text>
            </View>

            {/* Spiritual Tradition Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="library-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  What is your spiritual tradition?
                </Text>
              </View>
              <Text
                style={[styles.questionSubtitle, { color: colors.secondary }]}
              >
                This helps us personalize biblical references and spiritual
                language
              </Text>
              <View style={styles.optionsContainer}>
                {SPIRITUAL_TRADITIONS.map((tradition) => (
                  <TouchableOpacity
                    key={tradition.value}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor:
                          selectedTradition === tradition.value
                            ? colors.primary + "20"
                            : colors.surface,
                        borderColor:
                          selectedTradition === tradition.value
                            ? colors.primary
                            : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedTradition(tradition.value)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.optionIcon}>{tradition.icon}</Text>
                    <View style={styles.optionText}>
                      <Text
                        style={[styles.optionLabel, { color: colors.text }]}
                      >
                        {tradition.label}
                      </Text>
                      <Text
                        style={[
                          styles.optionDescription,
                          { color: colors.secondary },
                        ]}
                      >
                        {tradition.description}
                      </Text>
                    </View>
                    {selectedTradition === tradition.value && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Scripture Version Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="book-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  Preferred Scripture translation?
                </Text>
              </View>
              <Text
                style={[styles.questionSubtitle, { color: colors.secondary }]}
              >
                We'll use this version when sharing verses and passages
              </Text>
              <View style={styles.optionsContainer}>
                {SCRIPTURE_PREFERENCES.map((scripture) => (
                  <TouchableOpacity
                    key={scripture.value}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor:
                          selectedScripture === scripture.value
                            ? colors.primary + "20"
                            : colors.surface,
                        borderColor:
                          selectedScripture === scripture.value
                            ? colors.primary
                            : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedScripture(scripture.value)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.optionText}>
                      <Text
                        style={[styles.optionLabel, { color: colors.text }]}
                      >
                        {scripture.label}
                      </Text>
                      <Text
                        style={[
                          styles.optionDescription,
                          { color: colors.secondary },
                        ]}
                      >
                        {scripture.description}
                      </Text>
                    </View>
                    {selectedScripture === scripture.value && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Communication Style Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="chatbubble-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  How would you like us to communicate?
                </Text>
              </View>
              <Text
                style={[styles.questionSubtitle, { color: colors.secondary }]}
              >
                This affects the tone and style of all spiritual guidance
              </Text>
              <View style={styles.optionsContainer}>
                {COMMUNICATION_STYLES.map((style) => (
                  <TouchableOpacity
                    key={style.value}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor:
                          selectedCommunicationStyle === style.value
                            ? colors.primary + "20"
                            : colors.surface,
                        borderColor:
                          selectedCommunicationStyle === style.value
                            ? colors.primary
                            : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedCommunicationStyle(style.value)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.optionIcon}>{style.icon}</Text>
                    <View style={styles.optionText}>
                      <Text
                        style={[styles.optionLabel, { color: colors.text }]}
                      >
                        {style.label}
                      </Text>
                      <Text
                        style={[
                          styles.optionDescription,
                          { color: colors.secondary },
                        ]}
                      >
                        {style.description}
                      </Text>
                    </View>
                    {selectedCommunicationStyle === style.value && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Spiritual Interests Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="heart-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  What draws your spirit?
                </Text>
              </View>
              <Text
                style={[styles.questionSubtitle, { color: colors.secondary }]}
              >
                Select areas you'd like to explore
              </Text>
              <View style={styles.interestsGrid}>
                {SPIRITUAL_INTERESTS.map((interest) => (
                  <TouchableOpacity
                    key={interest.value}
                    style={[
                      styles.interestChip,
                      {
                        backgroundColor: selectedInterests.includes(
                          interest.value
                        )
                          ? colors.primary + "20"
                          : colors.surface,
                        borderColor: selectedInterests.includes(interest.value)
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                    onPress={() =>
                      toggleSelection(
                        selectedInterests,
                        interest.value,
                        setSelectedInterests
                      )
                    }
                    activeOpacity={0.7}
                  >
                    <Text style={styles.interestIcon}>{interest.icon}</Text>
                    <Text
                      style={[styles.interestLabel, { color: colors.text }]}
                    >
                      {interest.label}
                    </Text>
                  </TouchableOpacity>
                ))}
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
          >
            <AntDesign name="arrowleft" size={20} color={colors.text} />
            <Text style={[styles.backButtonText, { color: colors.text }]}>
              Back
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.nextButton, { backgroundColor: colors.primary }]}
            onPress={handleNext}
            activeOpacity={0.8}
          >
            <Text style={styles.nextButtonText}>Complete Journey</Text>
            <AntDesign name="arrowright" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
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
  questionSection: {
    marginBottom: 32,
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  questionIcon: {
    marginRight: 12,
  },
  questionTitle: {
    fontSize: 20,
    fontWeight: "600",
    flex: 1,
  },
  questionSubtitle: {
    fontSize: 14,
    marginBottom: 16,
    marginLeft: 36,
    lineHeight: 20,
  },
  optionsContainer: {
    marginLeft: 36,
    gap: 12,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  optionIcon: {
    fontSize: 24,
    marginRight: 16,
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  optionDescription: {
    fontSize: 14,
    marginTop: 2,
  },
  interestsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginLeft: 36,
  },
  interestChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    minWidth: 120,
  },
  interestIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  interestLabel: {
    fontSize: 14,
    fontWeight: "500",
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
});
