import { useOnboarding } from "@/contexts/OnboardingContext";
import { useTheme } from "@/contexts/ThemeContext";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Animated,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { isValidInput, sanitizeInput } from "../../utils/inputSanitizer";

interface PersonalInfoScreenProps {
  onNext: () => void;
  onBack: () => void;
}

// Life stage options for age selection
const LIFE_STAGES = [
  { value: "young-adult", label: "Young Adult", ageRange: "18-25", icon: "🌱" },
  { value: "adult", label: "Adult", ageRange: "26-40", icon: "🌿" },
  { value: "mature", label: "Mature", ageRange: "41-60", icon: "🌴" },
  { value: "wise", label: "Wise", ageRange: "60+", icon: "🌳" },
  {
    value: "prefer-not-say",
    label: "Prefer not to say",
    ageRange: "",
    icon: "💫",
  },
];

// Gender options for guidance preference
const GUIDANCE_PREFERENCES = [
  { value: "masculine", label: "Masculine perspective", icon: "♂️" },
  { value: "feminine", label: "Feminine perspective", icon: "♀️" },
  { value: "balanced", label: "Balanced approach", icon: "⚖️" },
  { value: "no-preference", label: "No preference", icon: "🕊️" },
];

export default function PersonalInfoScreen({
  onNext,
  onBack,
}: PersonalInfoScreenProps) {
  const { colors, isDark } = useTheme();
  const { onboardingData, updateUserProfile, canProceedToNext } =
    useOnboarding();

  // Local state for form fields
  const [name, setName] = useState(onboardingData.userProfile.name || "");
  const [nickname, setNickname] = useState(
    onboardingData.userProfile.nickname || ""
  );
  const [selectedLifeStage, setSelectedLifeStage] = useState(
    onboardingData.userProfile.age || ""
  );
  const [selectedGuidance, setSelectedGuidance] = useState(
    onboardingData.userProfile.gender || ""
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

  // Update context when fields change
  useEffect(() => {
    console.log("PersonalInfoScreen: Updating userProfile with:");
    console.log("  - onboardingData.isAnonymous:", onboardingData.isAnonymous);
    console.log("  - name:", name);
    console.log("  - nickname:", nickname);
    const profileUpdate = {
      name: onboardingData.isAnonymous ? undefined : name,
      nickname: onboardingData.isAnonymous ? nickname : undefined,
      age: selectedLifeStage || undefined,
      gender: selectedGuidance || undefined,
    };
    console.log("  - profileUpdate:", profileUpdate);
    updateUserProfile(profileUpdate);
  }, [
    name,
    nickname,
    selectedLifeStage,
    selectedGuidance,
    onboardingData.isAnonymous,
  ]);

  // Create gradient colors
  const gradientColors = isDark
    ? ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const)
    : ([colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const);

  const handleNext = () => {
    if (!canProceedToNext()) {
      const requiredField = onboardingData.isAnonymous ? "nickname" : "name";
      Alert.alert(
        "Let's complete this step",
        `Please share your ${requiredField} so we can personalize your journey.`
      );
      return;
    }
    onNext();
  };

  const handleNameChange = (text: string) => {
    const sanitized = sanitizeInput(text);
    if (isValidInput(sanitized)) {
      setName(sanitized);
    } else {
      setName("");
    }
  };

  const handleNicknameChange = (text: string) => {
    const sanitized = sanitizeInput(text);
    if (isValidInput(sanitized)) {
      setNickname(sanitized);
    } else {
      setNickname("");
    }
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
                Getting to know you
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                {onboardingData.isAnonymous
                  ? "Let's create your spiritual space with a name that brings you comfort"
                  : "Help us personalize your spiritual journey with a few gentle questions"}
              </Text>
            </View>

            {/* Name/Nickname Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="heart-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  {onboardingData.isAnonymous
                    ? "What name brings you comfort?"
                    : "What name brings you comfort?"}
                </Text>
              </View>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                placeholder={
                  onboardingData.isAnonymous
                    ? "Choose a meaningful nickname..."
                    : "Your name..."
                }
                placeholderTextColor={colors.secondary}
                value={onboardingData.isAnonymous ? nickname : name}
                onChangeText={
                  onboardingData.isAnonymous
                    ? handleNicknameChange
                    : handleNameChange
                }
                maxLength={50}
                autoCapitalize="words"
              />
            </View>

            {/* Life Stage Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="leaf-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  Tell us about your journey so far
                </Text>
              </View>
              <Text
                style={[styles.questionSubtitle, { color: colors.secondary }]}
              >
                What stage of life resonates with you?
              </Text>
              <View style={styles.optionsContainer}>
                {LIFE_STAGES.map((stage) => (
                  <TouchableOpacity
                    key={stage.value}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor:
                          selectedLifeStage === stage.value
                            ? colors.primary + "20"
                            : colors.surface,
                        borderColor:
                          selectedLifeStage === stage.value
                            ? colors.primary
                            : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedLifeStage(stage.value)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.optionIcon}>{stage.icon}</Text>
                    <View style={styles.optionText}>
                      <Text
                        style={[styles.optionLabel, { color: colors.text }]}
                      >
                        {stage.label}
                      </Text>
                      {stage.ageRange && (
                        <Text
                          style={[
                            styles.optionSubtext,
                            { color: colors.secondary },
                          ]}
                        >
                          {stage.ageRange}
                        </Text>
                      )}
                    </View>
                    {selectedLifeStage === stage.value && (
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

            {/* Guidance Preference Section */}
            <View style={styles.questionSection}>
              <View style={styles.questionHeader}>
                <Ionicons
                  name="compass-outline"
                  size={24}
                  color={colors.primary}
                  style={styles.questionIcon}
                />
                <Text style={[styles.questionTitle, { color: colors.text }]}>
                  How do you prefer to be guided?
                </Text>
              </View>
              <Text
                style={[styles.questionSubtitle, { color: colors.secondary }]}
              >
                This helps us provide the most appropriate spiritual guidance
              </Text>
              <View style={styles.optionsContainer}>
                {GUIDANCE_PREFERENCES.map((preference) => (
                  <TouchableOpacity
                    key={preference.value}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor:
                          selectedGuidance === preference.value
                            ? colors.primary + "20"
                            : colors.surface,
                        borderColor:
                          selectedGuidance === preference.value
                            ? colors.primary
                            : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedGuidance(preference.value)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.optionIcon}>{preference.icon}</Text>
                    <View style={styles.optionText}>
                      <Text
                        style={[styles.optionLabel, { color: colors.text }]}
                      >
                        {preference.label}
                      </Text>
                    </View>
                    {selectedGuidance === preference.value && (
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
            style={[
              styles.nextButton,
              {
                backgroundColor: canProceedToNext()
                  ? colors.primary
                  : colors.border,
                opacity: canProceedToNext() ? 1 : 0.6,
              },
            ]}
            onPress={handleNext}
            activeOpacity={0.8}
            disabled={!canProceedToNext()}
          >
            <Text style={styles.nextButtonText}>Continue</Text>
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
  textInput: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    fontSize: 16,
    marginLeft: 36,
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
  optionSubtext: {
    fontSize: 14,
    marginTop: 2,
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
