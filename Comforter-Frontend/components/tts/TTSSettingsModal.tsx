import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import type { Voice } from "expo-speech";
import { MaterialIcons, AntDesign } from "@expo/vector-icons";
import { useTTS } from "./TtsProvider";
import { useTheme } from "@/contexts/ThemeContext";
import { getBestVoicesForSelection, analyzeVoices } from "@/utils/voiceFilters";

interface TTSSettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function TTSSettingsModal({
  visible,
  onClose,
}: TTSSettingsModalProps) {
  const { colors } = useTheme();
  const { settings, setRate, setPitch, setVoice, getAvailableVoices } =
    useTTS();

  const [bestVoices, setBestVoices] = useState<{
    male: Voice | null;
    female: Voice | null;
  }>({ male: null, female: null });
  const [loadingVoices, setLoadingVoices] = useState(false);

  useEffect(() => {
    if (visible) {
      loadVoices();
    }
  }, [visible]);

  const loadVoices = async () => {
    setLoadingVoices(true);
    try {
      const availableVoices = await getAvailableVoices();

      // Debug: Analyze all voices (can be removed in production)
      console.log(
        `[TTS Settings] Found ${availableVoices.length} total voices`
      );
      if (__DEV__) {
        analyzeVoices(availableVoices);
      }

      // Get the best male and female voices only
      const voices = getBestVoicesForSelection(availableVoices);
      console.log(
        `[TTS Settings] Selected best male: ${voices.male?.name}, female: ${voices.female?.name}`
      );
      setBestVoices(voices);
    } catch (error) {
      console.error("[TTS Settings] Failed to load voices:", error);
    } finally {
      setLoadingVoices(false);
    }
  };

  const formatRate = (rate: number) => {
    return `${rate.toFixed(1)}x`;
  };

  const formatPitch = (pitch: number) => {
    return pitch.toFixed(1);
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          style={[styles.modalContent, { backgroundColor: colors.background }]}
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
              <AntDesign name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              Audio Settings
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {/* Speech Rate */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <MaterialIcons name="speed" size={20} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Speed
                </Text>
                <Text
                  style={[
                    styles.sectionValue,
                    { color: colors.tabIconDefault },
                  ]}
                >
                  {formatRate(settings.rate)}
                </Text>
              </View>
              <View style={styles.controlsContainer}>
                <TouchableOpacity
                  style={[
                    styles.controlButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setRate(Math.max(0.5, settings.rate - 0.1))}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="remove" size={20} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.valueDisplay}>
                  <Text style={[styles.valueText, { color: colors.text }]}>
                    {formatRate(settings.rate)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.controlButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setRate(Math.min(2.0, settings.rate + 0.1))}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="add" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Speech Pitch */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <MaterialIcons name="tune" size={20} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Pitch
                </Text>
                <Text
                  style={[
                    styles.sectionValue,
                    { color: colors.tabIconDefault },
                  ]}
                >
                  {formatPitch(settings.pitch)}
                </Text>
              </View>
              <View style={styles.controlsContainer}>
                <TouchableOpacity
                  style={[
                    styles.controlButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setPitch(Math.max(0.5, settings.pitch - 0.1))}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="remove" size={20} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.valueDisplay}>
                  <Text style={[styles.valueText, { color: colors.text }]}>
                    {formatPitch(settings.pitch)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.controlButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setPitch(Math.min(2.0, settings.pitch + 0.1))}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="add" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Voice Selection */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <MaterialIcons
                  name="record-voice-over"
                  size={20}
                  color={colors.primary}
                />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Voice
                </Text>
                {loadingVoices && (
                  <Text
                    style={[
                      styles.sectionValue,
                      { color: colors.tabIconDefault },
                    ]}
                  >
                    Loading...
                  </Text>
                )}
              </View>

              {loadingVoices ? (
                <View style={styles.loadingContainer}>
                  <Text
                    style={[
                      styles.loadingText,
                      { color: colors.tabIconDefault },
                    ]}
                  >
                    Loading available voices...
                  </Text>
                </View>
              ) : (
                <View style={styles.voicesContainer}>
                  {/* System Default Voice */}
                  <TouchableOpacity
                    style={[
                      styles.voiceOption,
                      settings.voice === undefined && styles.selectedVoice,
                      {
                        backgroundColor: colors.surface,
                        borderColor:
                          settings.voice === undefined
                            ? colors.primary
                            : colors.border,
                      },
                    ]}
                    onPress={() => setVoice(undefined as any)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.voiceText, { color: colors.text }]}>
                      System Default
                    </Text>
                    {settings.voice === undefined && (
                      <MaterialIcons
                        name="check"
                        size={18}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>

                  {/* Female Voice */}
                  {bestVoices.female && (
                    <TouchableOpacity
                      style={[
                        styles.voiceOption,
                        settings.voice === bestVoices.female.identifier &&
                          styles.selectedVoice,
                        {
                          backgroundColor: colors.surface,
                          borderColor:
                            settings.voice === bestVoices.female.identifier
                              ? colors.primary
                              : colors.border,
                        },
                      ]}
                      onPress={() =>
                        bestVoices.female &&
                        setVoice(bestVoices.female.identifier)
                      }
                      activeOpacity={0.7}
                    >
                      <View style={styles.voiceInfo}>
                        <Text
                          style={[styles.voiceText, { color: colors.text }]}
                        >
                          Female Voice
                        </Text>
                        <Text
                          style={[
                            styles.voiceSubtext,
                            { color: colors.tabIconDefault },
                          ]}
                        >
                          {bestVoices.female.name}
                        </Text>
                      </View>
                      {settings.voice === bestVoices.female.identifier && (
                        <MaterialIcons
                          name="check"
                          size={18}
                          color={colors.primary}
                        />
                      )}
                    </TouchableOpacity>
                  )}

                  {/* Male Voice */}
                  {bestVoices.male && (
                    <TouchableOpacity
                      style={[
                        styles.voiceOption,
                        settings.voice === bestVoices.male.identifier &&
                          styles.selectedVoice,
                        {
                          backgroundColor: colors.surface,
                          borderColor:
                            settings.voice === bestVoices.male.identifier
                              ? colors.primary
                              : colors.border,
                        },
                      ]}
                      onPress={() =>
                        bestVoices.male && setVoice(bestVoices.male.identifier)
                      }
                      activeOpacity={0.7}
                    >
                      <View style={styles.voiceInfo}>
                        <Text
                          style={[styles.voiceText, { color: colors.text }]}
                        >
                          Male Voice
                        </Text>
                        <Text
                          style={[
                            styles.voiceSubtext,
                            { color: colors.tabIconDefault },
                          ]}
                        >
                          {bestVoices.male.name}
                        </Text>
                      </View>
                      {settings.voice === bestVoices.male.identifier && (
                        <MaterialIcons
                          name="check"
                          size={18}
                          color={colors.primary}
                        />
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Reset to Defaults */}
            <View style={styles.section}>
              <TouchableOpacity
                style={[
                  styles.resetButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => {
                  setRate(1.0);
                  setPitch(1.0);
                  setVoice(undefined as any);
                }}
                activeOpacity={0.7}
              >
                <MaterialIcons
                  name="refresh"
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.resetButtonText, { color: colors.text }]}>
                  Reset to Defaults
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.95)", // Match MiniAudioController dark theme
    justifyContent: "flex-end",
  },
  modalContent: {
    maxHeight: "80%",
    backgroundColor: "rgba(0, 0, 0, 0.95)", // Dark background to match MiniAudioController
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 32,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.35, // Increased shadow opacity
    shadowRadius: 16, // Increased shadow radius
    elevation: 16, // Increased elevation for Android
    borderWidth: 1, // Add border for definition
    borderColor: "rgba(255, 255, 255, 0.2)", // Lighter border for visibility on dark background
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "500",
    marginLeft: 8,
    flex: 1,
  },
  sectionValue: {
    fontSize: 14,
    fontWeight: "500",
  },
  sliderContainer: {
    marginHorizontal: 4,
  },
  controlsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2, // Increased border width for better visibility
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3, // Add elevation for Android
  },
  valueDisplay: {
    minWidth: 60,
    alignItems: "center",
  },
  valueText: {
    fontSize: 16,
    fontWeight: "600",
  },
  slider: {
    height: 40,
  },
  sliderLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -8,
  },
  sliderLabel: {
    fontSize: 12,
  },
  voicesContainer: {
    gap: 8,
  },
  voiceOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  selectedVoice: {
    borderWidth: 2,
  },
  voiceInfo: {
    flex: 1,
  },
  voiceText: {
    fontSize: 15,
    fontWeight: "500",
  },
  voiceSubtext: {
    fontSize: 13,
    fontWeight: "400",
    marginTop: 2,
  },
  voiceLanguage: {
    fontSize: 13,
    marginTop: 2,
  },
  loadingContainer: {
    padding: 20,
    alignItems: "center",
  },
  loadingText: {
    fontSize: 14,
  },
  resetButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 2, // Increased border width
    gap: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2, // Add elevation for Android
  },
  resetButtonText: {
    fontSize: 15,
    fontWeight: "500",
  },
});
