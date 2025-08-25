import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { useTTS } from "./TtsProvider";
import { useTheme } from "@/contexts/ThemeContext";

interface TtsSettingsProps {
  visible: boolean;
  onClose: () => void;
}

export default function TtsSettings({ visible, onClose }: TtsSettingsProps) {
  const { colors } = useTheme();
  const { settings, setRate, setPitch, setVoice, getAvailableVoices } =
    useTTS();

  const [availableVoices, setAvailableVoices] = useState<any[]>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);

  // Load available voices when modal opens
  useEffect(() => {
    if (visible) {
      loadVoices();
    }
  }, [visible]);

  const loadVoices = async () => {
    setLoadingVoices(true);
    try {
      const voices = await getAvailableVoices();
      setAvailableVoices(voices);
    } catch (error) {
      console.error("Failed to load voices:", error);
    } finally {
      setLoadingVoices(false);
    }
  };

  const formatVoiceName = (voice: any) => {
    if (typeof voice === "string") return voice;
    return voice.name || voice.identifier || voice.language || "Unknown Voice";
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={[styles.container, { backgroundColor: colors.background }]}
        activeOpacity={1}
        onPress={() => {}} // Prevent click-through
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <MaterialIcons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            TTS Settings
          </Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Speed Control */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MaterialIcons name="speed" size={20} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Speed
              </Text>
            </View>
            <View style={styles.sliderContainer}>
              <Text
                style={[styles.sliderLabel, { color: colors.tabIconDefault }]}
              >
                Slow
              </Text>
              <Slider
                style={styles.slider}
                minimumValue={0.5}
                maximumValue={2.0}
                value={settings.rate}
                onValueChange={setRate}
                minimumTrackTintColor={colors.primary}
                maximumTrackTintColor={colors.border}
                thumbTintColor={colors.primary}
                step={0.1}
              />
              <Text
                style={[styles.sliderLabel, { color: colors.tabIconDefault }]}
              >
                Fast
              </Text>
            </View>
            <Text style={[styles.valueText, { color: colors.text }]}>
              {settings.rate.toFixed(1)}x
            </Text>
          </View>

          {/* Pitch Control */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MaterialIcons
                name="graphic-eq"
                size={20}
                color={colors.primary}
              />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Pitch
              </Text>
            </View>
            <View style={styles.sliderContainer}>
              <Text
                style={[styles.sliderLabel, { color: colors.tabIconDefault }]}
              >
                Low
              </Text>
              <Slider
                style={styles.slider}
                minimumValue={0.5}
                maximumValue={2.0}
                value={settings.pitch}
                onValueChange={setPitch}
                minimumTrackTintColor={colors.primary}
                maximumTrackTintColor={colors.border}
                thumbTintColor={colors.primary}
                step={0.1}
              />
              <Text
                style={[styles.sliderLabel, { color: colors.tabIconDefault }]}
              >
                High
              </Text>
            </View>
            <Text style={[styles.valueText, { color: colors.text }]}>
              {settings.pitch.toFixed(1)}x
            </Text>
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
            </View>

            {loadingVoices ? (
              <Text
                style={[styles.loadingText, { color: colors.tabIconDefault }]}
              >
                Loading voices...
              </Text>
            ) : availableVoices.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.voicesScroll}
              >
                <TouchableOpacity
                  style={[
                    styles.voiceButton,
                    {
                      backgroundColor: !settings.voice
                        ? colors.primary
                        : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setVoice("")}
                >
                  <Text
                    style={[
                      styles.voiceButtonText,
                      { color: !settings.voice ? "white" : colors.text },
                    ]}
                  >
                    System Default
                  </Text>
                </TouchableOpacity>
                {availableVoices.map((voice, index) => {
                  const voiceId =
                    voice.identifier || voice.name || `voice_${index}`;
                  const isSelected = settings.voice === voiceId;
                  return (
                    <TouchableOpacity
                      key={voiceId}
                      style={[
                        styles.voiceButton,
                        {
                          backgroundColor: isSelected
                            ? colors.primary
                            : colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={() => setVoice(voiceId)}
                    >
                      <Text
                        style={[
                          styles.voiceButtonText,
                          { color: isSelected ? "white" : colors.text },
                        ]}
                      >
                        {formatVoiceName(voice)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <Text
                style={[styles.noVoicesText, { color: colors.tabIconDefault }]}
              >
                No additional voices available
              </Text>
            )}
          </View>

          {/* Reset to Defaults */}
          <TouchableOpacity
            style={[styles.resetButton, { borderColor: colors.border }]}
            onPress={() => {
              setRate(1.0);
              setPitch(1.0);
              setVoice("");
            }}
          >
            <MaterialIcons name="restore" size={20} color={colors.primary} />
            <Text style={[styles.resetButtonText, { color: colors.primary }]}>
              Reset to Defaults
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </TouchableOpacity>
    </Modal>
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
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  sliderContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  sliderLabel: {
    fontSize: 12,
    width: 40,
    textAlign: "center",
  },
  slider: {
    flex: 1,
    height: 40,
    marginHorizontal: 16,
  },
  valueText: {
    fontSize: 14,
    textAlign: "center",
    fontWeight: "500",
  },
  loadingText: {
    fontSize: 14,
    textAlign: "center",
    fontStyle: "italic",
  },
  voicesScroll: {
    marginVertical: 8,
  },
  voiceButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
    minWidth: 100,
  },
  voiceButtonText: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
  },
  noVoicesText: {
    fontSize: 14,
    textAlign: "center",
    fontStyle: "italic",
    marginVertical: 16,
  },
  resetButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    marginVertical: 24,
    borderWidth: 1,
    borderRadius: 12,
  },
  resetButtonText: {
    fontSize: 16,
    fontWeight: "500",
    marginLeft: 8,
  },
});
