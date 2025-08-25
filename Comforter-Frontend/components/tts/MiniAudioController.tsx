import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useTTS } from "./TtsProvider";
import { useTheme } from "@/contexts/ThemeContext";

interface MiniAudioControllerProps {
  onSettingsPress?: () => void;
}

export default function MiniAudioController({
  onSettingsPress,
}: MiniAudioControllerProps) {
  const { colors } = useTheme();
  const {
    isPlaying,
    isPaused,
    currentVerseNum,
    queue,
    pause,
    resume,
    stop,
    next,
    prev,
  } = useTTS();

  // Don't show if no queue
  if (queue.length === 0) {
    return null;
  }

  const handlePlayPause = () => {
    if (isPlaying) {
      pause();
    } else if (isPaused) {
      resume();
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: "rgba(0, 0, 0, 0.95)", // Dark black with slight transparency
          borderColor: colors.border,
        },
      ]}
    >
      {/* Previous Button */}
      <TouchableOpacity
        onPress={prev}
        style={[styles.controlButton, { backgroundColor: colors.background }]}
        activeOpacity={0.7}
      >
        <MaterialIcons name="skip-previous" size={20} color={colors.text} />
      </TouchableOpacity>

      {/* Play/Pause Button */}
      <TouchableOpacity
        onPress={handlePlayPause}
        style={[styles.playButton, { backgroundColor: colors.primary }]}
        activeOpacity={0.8}
      >
        <MaterialIcons
          name={isPlaying ? "pause" : "play-arrow"}
          size={24}
          color="white"
        />
      </TouchableOpacity>

      {/* Next Button */}
      <TouchableOpacity
        onPress={next}
        style={[styles.controlButton, { backgroundColor: colors.background }]}
        activeOpacity={0.7}
      >
        <MaterialIcons name="skip-next" size={20} color={colors.text} />
      </TouchableOpacity>

      {/* Current Verse Info */}
      <View style={styles.verseInfo}>
        <Text style={[styles.verseText, { color: "white" }]}>
          {currentVerseNum ? `Verse ${currentVerseNum}` : "Ready"}
        </Text>
        <Text
          style={[styles.statusText, { color: "rgba(255, 255, 255, 0.7)" }]}
        >
          {isPlaying ? "Playing" : isPaused ? "Paused" : "Stopped"}
        </Text>
      </View>

      {/* Settings Button */}
      {onSettingsPress && (
        <TouchableOpacity
          onPress={onSettingsPress}
          style={[styles.controlButton, { backgroundColor: colors.background }]}
          activeOpacity={0.7}
        >
          <MaterialIcons name="settings" size={18} color={colors.text} />
        </TouchableOpacity>
      )}

      {/* Stop Button */}
      <TouchableOpacity
        onPress={stop}
        style={[styles.controlButton, { backgroundColor: colors.background }]}
        activeOpacity={0.7}
      >
        <MaterialIcons name="stop" size={18} color={colors.text} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 80, // Above bottom bar
    height: 64,
    borderRadius: 16,
    opacity: 0.99,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 12,
    zIndex: 1000,
  },
  controlButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  verseInfo: {
    flex: 1,
    marginLeft: 8,
  },
  verseText: {
    fontSize: 14,
    fontWeight: "600",
  },
  statusText: {
    fontSize: 12,
    marginTop: 1,
  },
});
