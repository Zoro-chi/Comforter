import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Switch,
  ActivityIndicator,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/hooks/useToast";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { bookmarkService } from "@/services/bookmarkService";
import { aiService } from "@/services/aiService";
import useDisplayName from "@/hooks/useDisplayName";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PRAYER_DRAFTS_KEY = "prayer_drafts";

interface PrayerDraft {
  id: string;
  title: string;
  content: string;
  prompt: string;
  createdAt: string;
  isGenerated: boolean;
}

interface PrayerTemplate {
  id: string;
  title: string;
  prompt: string;
  icon: string;
}

interface Bookmark {
  id: number;
  title: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

const PRAYER_TEMPLATES: PrayerTemplate[] = [
  {
    id: "gratitude",
    title: "Gratitude",
    prompt:
      "Help me write a prayer of thanksgiving and gratitude for the blessings in my life",
    icon: "favorite",
  },
  {
    id: "healing",
    title: "Healing",
    prompt:
      "Guide me in writing a prayer for healing and comfort during difficult times",
    icon: "healing",
  },
  {
    id: "guidance",
    title: "Guidance",
    prompt:
      "Help me craft a prayer seeking wisdom and direction for important decisions",
    icon: "explore",
  },
  {
    id: "family",
    title: "Family",
    prompt: "Assist me in writing a prayer for my family's wellbeing and unity",
    icon: "family-restroom",
  },
  {
    id: "peace",
    title: "Peace",
    prompt:
      "Help me write a prayer for inner peace and calm in times of anxiety",
    icon: "self-improvement",
  },
  {
    id: "strength",
    title: "Strength",
    prompt:
      "Guide me in writing a prayer for strength and courage to face challenges",
    icon: "fitness-center",
  },
];

export default function PrayersScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const displayName = useDisplayName();

  const handleBackPress = () => {
    console.log("handleBackPress called");
    console.log("router.canGoBack():", router.canGoBack());

    if (router.canGoBack()) {
      console.log("Going back");
      router.back();
    } else {
      // If there's no history to go back to (e.g., direct navigation or refresh),
      // navigate to the main screen
      console.log("Navigating to tabs");
      router.push("/(tabs)");
    }
  };

  // State
  const [showComposer, setShowComposer] = useState(false);
  const [composerPrompt, setComposerPrompt] = useState("");
  const [generatedPrayer, setGeneratedPrayer] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [usePersonalization, setUsePersonalization] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [prayerTitle, setPrayerTitle] = useState("");
  const [selectedTone, setSelectedTone] = useState("reverent");
  const [selectedLength, setSelectedLength] = useState("medium");
  const [selectedPrayer, setSelectedPrayer] = useState<Bookmark | null>(null);
  const [showPrayerDetails, setShowPrayerDetails] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<PrayerDraft | null>(null);
  const [showDraftDetails, setShowDraftDetails] = useState(false);

  // Load saved prayers (using bookmarks with category "prayer")
  const {
    data: savedPrayers = [],
    isLoading: loadingPrayers,
    refetch: refetchPrayers,
  } = useQuery({
    queryKey: ["bookmarks", "prayer"],
    queryFn: async () => {
      const bookmarks = await bookmarkService.getUserBookmarks();
      return bookmarks.filter((bookmark) => bookmark.category === "prayer");
    },
  });

  // Load drafts from local storage
  const [drafts, setDrafts] = useState<PrayerDraft[]>([]);
  useEffect(() => {
    loadDrafts();
  }, []);

  const loadDrafts = async () => {
    try {
      const savedDrafts = await AsyncStorage.getItem(PRAYER_DRAFTS_KEY);
      if (savedDrafts) {
        setDrafts(JSON.parse(savedDrafts));
      }
    } catch (error) {
      console.error("Error loading drafts:", error);
    }
  };

  const saveDraft = async (draft: PrayerDraft) => {
    try {
      const updatedDrafts = [draft, ...drafts.filter((d) => d.id !== draft.id)];
      setDrafts(updatedDrafts);
      await AsyncStorage.setItem(
        PRAYER_DRAFTS_KEY,
        JSON.stringify(updatedDrafts)
      );
    } catch (error) {
      console.error("Error saving draft:", error);
      toast.error("Failed to save draft");
    }
  };

  const deleteDraft = async (draftId: string) => {
    try {
      const updatedDrafts = drafts.filter((d) => d.id !== draftId);
      setDrafts(updatedDrafts);
      await AsyncStorage.setItem(
        PRAYER_DRAFTS_KEY,
        JSON.stringify(updatedDrafts)
      );
      toast.success("Draft deleted");
    } catch (error) {
      console.error("Error deleting draft:", error);
      toast.error("Failed to delete draft");
    }
  };

  const generatePrayer = async () => {
    if (!composerPrompt.trim()) {
      toast.error("Please enter a prayer request or select a template");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await aiService.generatePrayer({
        prompt: composerPrompt,
        tone: selectedTone,
        length: selectedLength,
        use_name: usePersonalization,
      });

      setGeneratedPrayer(response.prayer);
      toast.success("Prayer generated successfully");
    } catch (error) {
      console.error("Error generating prayer:", error);
      const msg =
        (error as any)?.message ||
        "Failed to generate prayer. Please try again.";
      // Show a friendly short toast but include the error message for more detail
      toast.error(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const savePrayerAsDraft = async () => {
    if (!generatedPrayer.trim() && !composerPrompt.trim()) return;

    const draft: PrayerDraft = {
      id: Date.now().toString(),
      title: prayerTitle || "Untitled Prayer",
      content: generatedPrayer || composerPrompt,
      prompt: composerPrompt,
      createdAt: new Date().toISOString(),
      isGenerated: !!generatedPrayer,
    };

    await saveDraft(draft);
    toast.success("Prayer saved as draft");
  };

  const savePrayerToBookmarks = async () => {
    if (!generatedPrayer.trim()) {
      toast.error("No prayer to save");
      return;
    }

    try {
      await bookmarkService.createBookmark({
        title: prayerTitle || "Generated Prayer",
        content: generatedPrayer,
        category: "prayer",
        tags: ["prayer", selectedTemplate || "generated"],
        description: composerPrompt,
      });

      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      toast.success("Prayer saved to bookmarks");
      resetComposer();
    } catch (error) {
      console.error("Error saving prayer:", error);
      toast.error("Failed to save prayer");
    }
  };

  const resetComposer = () => {
    setShowComposer(false);
    setComposerPrompt("");
    setGeneratedPrayer("");
    setPrayerTitle("");
    setSelectedTemplate(null);
    setSelectedTone("reverent");
    setSelectedLength("medium");
  };

  const openPrayerDetails = (prayer: Bookmark) => {
    setSelectedPrayer(prayer);
    setShowPrayerDetails(true);
  };

  const closePrayerDetails = () => {
    setSelectedPrayer(null);
    setShowPrayerDetails(false);
  };

  const openDraftDetails = (draft: PrayerDraft) => {
    setSelectedDraft(draft);
    setShowDraftDetails(true);
  };

  const closeDraftDetails = () => {
    setSelectedDraft(null);
    setShowDraftDetails(false);
  };

  const selectTemplate = (template: PrayerTemplate) => {
    setComposerPrompt(template.prompt);
    setSelectedTemplate(template.id);
    setShowComposer(true);
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      flex: 1,
      padding: 20,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: insets.top + 16,
      paddingBottom: 16,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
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
    addPrayer: {
      fontSize: 15,
      fontWeight: "600",
      flex: 1,
      textAlign: "center",
      marginHorizontal: 12,
    },
    composeButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    composeButtonText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: "500",
    },
    section: {
      marginBottom: 32,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 16,
    },
    templatesGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    templateCard: {
      backgroundColor: colors.surface,
      padding: 16,
      borderRadius: 12,
      alignItems: "center",
      width: "48%",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    templateTitle: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.text,
      marginTop: 8,
      textAlign: "center",
    },
    prayerCard: {
      backgroundColor: colors.surface,
      padding: 16,
      marginBottom: 12,
      borderRadius: 12,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    prayerTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 8,
    },
    prayerContent: {
      fontSize: 14,
      color: colors.secondary,
      lineHeight: 20,
      marginBottom: 8,
    },
    prayerMeta: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    prayerDate: {
      fontSize: 12,
      color: colors.secondary,
    },
    prayerDetailsModal: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
    },
    prayerDetailsContent: {
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 20,
      margin: 20,
      maxHeight: "80%",
      width: "90%",
    },
    prayerDetailsHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    prayerDetailsTitle: {
      fontSize: 20,
      fontWeight: "600",
      color: colors.text,
      flex: 1,
    },
    prayerDetailsBody: {
      fontSize: 16,
      color: colors.text,
      lineHeight: 24,
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      padding: 32,
    },
    emptyIcon: {
      marginBottom: 16,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 8,
      textAlign: "center",
    },
    emptyDescription: {
      fontSize: 14,
      color: colors.secondary,
      textAlign: "center",
      lineHeight: 20,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "flex-end",
    },
    modalContent: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: "90%",
      paddingTop: 20,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "600",
      color: colors.text,
    },
    modalBody: {
      padding: 20,
    },
    input: {
      backgroundColor: colors.surface,
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      color: colors.text,
      textAlignVertical: "top",
      marginBottom: 16,
    },
    toggleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    toggleLabel: {
      fontSize: 16,
      color: colors.text,
    },
    toggleDescription: {
      fontSize: 12,
      color: colors.secondary,
      marginTop: 2,
    },
    generateButton: {
      backgroundColor: colors.primary,
      padding: 16,
      borderRadius: 8,
      alignItems: "center",
      marginBottom: 16,
    },
    generateButtonDisabled: {
      opacity: 0.6,
    },
    generateButtonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
    generatedPrayer: {
      backgroundColor: colors.surface,
      padding: 16,
      borderRadius: 8,
      marginBottom: 16,
    },
    generatedPrayerText: {
      fontSize: 16,
      lineHeight: 24,
      color: colors.text,
    },
    actionButtons: {
      flexDirection: "row",
      gap: 12,
    },
    actionButton: {
      flex: 1,
      backgroundColor: colors.surface,
      padding: 12,
      borderRadius: 8,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    actionButtonPrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    actionButtonText: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.text,
    },
    actionButtonTextPrimary: {
      color: "#fff",
    },
    selectorRow: {
      marginBottom: 16,
    },
    selectorLabel: {
      fontSize: 16,
      color: colors.text,
      marginBottom: 8,
      fontWeight: "500",
    },
    optionButtons: {
      flexDirection: "row",
      gap: 8,
    },
    optionButton: {
      flex: 1,
      backgroundColor: colors.surface,
      padding: 10,
      borderRadius: 8,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    optionButtonSelected: {
      backgroundColor: colors.primary + "20",
      borderColor: colors.primary,
    },
    optionButtonText: {
      fontSize: 14,
      color: colors.text,
      fontWeight: "500",
    },
    optionButtonTextSelected: {
      color: colors.primary,
      fontWeight: "600",
    },
    headerWithBack: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[styles.headerWithBack, { borderBottomColor: colors.border }]}
      >
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Prayers
        </Text>
        <TouchableOpacity
          style={styles.composeButton}
          onPress={() => setShowComposer(true)}
        >
          {/* <Ionicons name="add" size={24} color={colors.primary} /> */}
          <Text style={[styles.addPrayer, { color: colors.text }]}>
            New Prayer
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Prayer Templates */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Start</Text>
          <View style={styles.templatesGrid}>
            {PRAYER_TEMPLATES.map((template) => (
              <TouchableOpacity
                key={template.id}
                style={styles.templateCard}
                onPress={() => selectTemplate(template)}
              >
                <MaterialIcons
                  name={template.icon as any}
                  size={32}
                  color={colors.primary}
                />
                <Text style={styles.templateTitle}>{template.title}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Drafts */}
        {drafts.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Drafts</Text>
            {drafts.slice(0, 3).map((draft) => (
              <TouchableOpacity
                key={draft.id}
                style={styles.prayerCard}
                onPress={() => openDraftDetails(draft)}
              >
                <Text style={styles.prayerTitle}>{draft.title}</Text>
                <Text style={styles.prayerContent} numberOfLines={3}>
                  {draft.content}
                </Text>
                <View style={styles.prayerMeta}>
                  <Text style={styles.prayerDate}>
                    {new Date(draft.createdAt).toLocaleDateString()}
                  </Text>
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      deleteDraft(draft.id);
                    }}
                  >
                    <MaterialIcons
                      name="delete-outline"
                      size={20}
                      color={colors.secondary}
                    />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Saved Prayers */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Saved Prayers</Text>
          {loadingPrayers ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : savedPrayers.length > 0 ? (
            savedPrayers.map((prayer) => (
              <TouchableOpacity
                key={prayer.id}
                style={styles.prayerCard}
                onPress={() => openPrayerDetails(prayer)}
              >
                <Text style={styles.prayerTitle}>{prayer.title}</Text>
                <Text style={styles.prayerContent} numberOfLines={3}>
                  {prayer.content}
                </Text>
                <View style={styles.prayerMeta}>
                  <Text style={styles.prayerDate}>
                    {new Date(prayer.createdAt).toLocaleDateString()}
                  </Text>
                  <MaterialIcons
                    name="bookmark"
                    size={20}
                    color={colors.primary}
                  />
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyState}>
              <MaterialIcons
                name="auto-awesome"
                size={48}
                color={colors.secondary}
                style={styles.emptyIcon}
              />
              <Text style={styles.emptyTitle}>No saved prayers yet</Text>
              <Text style={styles.emptyDescription}>
                Use the AI composer to create personalized prayers and save your
                favorites
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Prayer Details Modal */}
      <Modal
        visible={showPrayerDetails}
        transparent={true}
        animationType="fade"
        onRequestClose={closePrayerDetails}
      >
        <View style={styles.prayerDetailsModal}>
          <View style={styles.prayerDetailsContent}>
            <View style={styles.prayerDetailsHeader}>
              <Text style={styles.prayerDetailsTitle}>
                {selectedPrayer?.title}
              </Text>
              <TouchableOpacity onPress={closePrayerDetails}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.prayerDetailsBody}>
                {selectedPrayer?.content}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Draft Details Modal */}
      <Modal
        visible={showDraftDetails}
        transparent={true}
        animationType="fade"
        onRequestClose={closeDraftDetails}
      >
        <View style={styles.prayerDetailsModal}>
          <View style={styles.prayerDetailsContent}>
            <View style={styles.prayerDetailsHeader}>
              <Text style={styles.prayerDetailsTitle}>
                {selectedDraft?.title}
              </Text>
              <TouchableOpacity onPress={closeDraftDetails}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.prayerDetailsBody}>
                {selectedDraft?.content}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Prayer Composer Modal */}
      <Modal
        visible={showComposer}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={resetComposer}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Compose Prayer</Text>
            <TouchableOpacity onPress={resetComposer}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.modalBody}
            showsVerticalScrollIndicator={false}
          >
            {/* Title Input */}
            <TextInput
              style={styles.input}
              placeholder="Prayer title (optional)"
              placeholderTextColor={colors.secondary}
              value={prayerTitle}
              onChangeText={setPrayerTitle}
            />

            {/* Prompt Input */}
            <TextInput
              style={[styles.input, { minHeight: 100 }]}
              placeholder="What would you like to pray about? Be specific about your situation, feelings, or requests..."
              placeholderTextColor={colors.secondary}
              value={composerPrompt}
              onChangeText={setComposerPrompt}
              multiline
              numberOfLines={4}
            />

            {/* Personalization Toggle */}
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLabel}>Use my preferences</Text>
                <Text style={styles.toggleDescription}>
                  Include your name ({displayName}) and personal preferences
                </Text>
              </View>
              <Switch
                value={usePersonalization}
                onValueChange={setUsePersonalization}
                trackColor={{
                  false: colors.border,
                  true: colors.primary + "50",
                }}
                thumbColor={
                  usePersonalization ? colors.primary : colors.secondary
                }
              />
            </View>

            {/* Tone Selection */}
            <View style={styles.selectorRow}>
              <Text style={styles.selectorLabel}>Prayer Tone</Text>
              <View style={styles.optionButtons}>
                {["reverent", "conversational", "liturgical"].map((tone) => (
                  <TouchableOpacity
                    key={tone}
                    style={[
                      styles.optionButton,
                      selectedTone === tone && styles.optionButtonSelected,
                    ]}
                    onPress={() => setSelectedTone(tone)}
                  >
                    <Text
                      style={[
                        styles.optionButtonText,
                        selectedTone === tone &&
                          styles.optionButtonTextSelected,
                      ]}
                    >
                      {tone.charAt(0).toUpperCase() + tone.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Length Selection */}
            <View style={styles.selectorRow}>
              <Text style={styles.selectorLabel}>Prayer Length</Text>
              <View style={styles.optionButtons}>
                {["short", "medium", "long"].map((length) => (
                  <TouchableOpacity
                    key={length}
                    style={[
                      styles.optionButton,
                      selectedLength === length && styles.optionButtonSelected,
                    ]}
                    onPress={() => setSelectedLength(length)}
                  >
                    <Text
                      style={[
                        styles.optionButtonText,
                        selectedLength === length &&
                          styles.optionButtonTextSelected,
                      ]}
                    >
                      {length.charAt(0).toUpperCase() + length.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Generate Button */}
            <TouchableOpacity
              style={[
                styles.generateButton,
                (isGenerating || !composerPrompt.trim()) &&
                  styles.generateButtonDisabled,
              ]}
              onPress={generatePrayer}
              disabled={isGenerating || !composerPrompt.trim()}
            >
              {isGenerating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.generateButtonText}>Generate Prayer</Text>
              )}
            </TouchableOpacity>

            {/* Generated Prayer */}
            {generatedPrayer ? (
              <View style={styles.generatedPrayer}>
                <Text style={styles.generatedPrayerText}>
                  {generatedPrayer}
                </Text>
              </View>
            ) : null}

            {/* Action Buttons */}
            {generatedPrayer && (
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={savePrayerAsDraft}
                >
                  <Text style={styles.actionButtonText}>Save Draft</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.actionButtonPrimary]}
                  onPress={savePrayerToBookmarks}
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      styles.actionButtonTextPrimary,
                    ]}
                  >
                    Save Prayer
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
