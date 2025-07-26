import { useThemeColor } from "@/hooks/useThemeColor";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Alert, Platform, TouchableOpacity } from "react-native";

// Conditional import for Voice
let Voice: any = null;
try {
  if (Platform.OS !== "web") {
    Voice = require("@react-native-voice/voice").default;
  }
} catch (error) {
  console.warn("Voice library not available:", error);
}

// Web Speech API types
declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

interface SpeechToTextProps {
  onResult: (text: string) => void;
  size?: number;
  color?: string;
  disabled?: boolean;
}

export const SpeechToText: React.FC<SpeechToTextProps> = ({
  onResult,
  size = 20,
  color,
  disabled = false,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);
  const iconColor = useThemeColor({}, "icon");
  const primaryColor = useThemeColor({}, "primary");

  const micColor = color || (isListening ? primaryColor : iconColor);

  useEffect(() => {
    if (Platform.OS === "web") {
      initializeWebSpeechRecognition();
    } else {
      initializeMobileSpeechRecognition();
    }

    return () => {
      if (recognition) {
        recognition.stop();
      }
      if (Platform.OS !== "web" && Voice) {
        try {
          Voice.stop();
          Voice.cancel();
          // Remove all listeners to prevent cross-component interference
          Voice.removeAllListeners();
        } catch (error) {
          console.warn("Error cleaning up Voice:", error);
        }
      }
    };
  }, [onResult]); // Add onResult as dependency to re-initialize when it changes

  const initializeWebSpeechRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech recognition not supported in this browser");
      return;
    }

    const recognitionInstance = new SpeechRecognition();
    recognitionInstance.continuous = false;
    recognitionInstance.interimResults = false;
    recognitionInstance.lang = "en-US";

    recognitionInstance.onstart = () => {
      setIsListening(true);
    };

    recognitionInstance.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      onResult(transcript);
      setIsListening(false);
    };

    recognitionInstance.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);

      // Silently handle "no speech detected" errors - these are common and not user errors
      if (event.error === "no-speech") {
        console.log("No speech detected - this is normal, no alert needed");
        return;
      }

      let errorMessage = "Speech recognition failed. Please try again.";
      switch (event.error) {
        case "network":
          errorMessage = "Network error. Please check your connection.";
          break;
        case "not-allowed":
          errorMessage =
            "Microphone access denied. Please enable microphone permissions.";
          break;
        case "aborted":
          // This is normal when user stops early, don't show error
          return;
      }

      Alert.alert("Speech Recognition Error", errorMessage);
    };

    recognitionInstance.onend = () => {
      setIsListening(false);
    };

    setRecognition(recognitionInstance);
  };

  const initializeMobileSpeechRecognition = () => {
    if (!Voice) {
      console.warn("Voice library not available");
      return;
    }

    try {
      // Remove any existing listeners first to prevent conflicts
      Voice.removeAllListeners();

      Voice.onSpeechStart = () => {
        setIsListening(true);
      };

      Voice.onSpeechEnd = () => {
        setIsListening(false);
      };

      Voice.onSpeechResults = (event: any) => {
        if (event.value && event.value.length > 0) {
          const transcript = event.value[0];
          onResult(transcript);
          setIsListening(false);
        }
      };

      Voice.onSpeechError = (event: any) => {
        console.error("Mobile speech recognition error:", event.error);
        setIsListening(false);

        // Silently handle "already started" errors
        if (event.error?.message?.includes("already started")) {
          console.log(
            "Speech recognition already started - attempting cleanup"
          );
          try {
            Voice.stop();
            Voice.cancel();
          } catch (cleanupError) {
            console.log("Cleanup completed");
          }
          return;
        }

        // Silently handle "no speech detected" errors - these are common and not user errors
        if (
          event.error?.message?.includes("No speech detected") ||
          event.error?.message?.includes("1110") ||
          event.error?.code === "recognition_fail"
        ) {
          console.log("No speech detected - this is normal, no alert needed");
          return;
        }

        let errorMessage = "Speech recognition failed. Please try again.";
        switch (event.error?.code) {
          case "2":
            errorMessage = "Network error. Please check your connection.";
            break;
          case "7":
            errorMessage = "No speech detected. Please try speaking again.";
            break;
          case "9":
            errorMessage =
              "Microphone access denied. Please enable microphone permissions.";
            break;
        }

        Alert.alert("Speech Recognition Error", errorMessage);
      };
    } catch (error) {
      console.error("Error initializing mobile speech recognition:", error);
    }
  };

  const startListening = async () => {
    if (disabled || isListening) return;

    try {
      if (Platform.OS === "web") {
        if (!recognition) {
          Alert.alert(
            "Speech Recognition Unavailable",
            "Speech recognition is not supported in this browser or requires HTTPS."
          );
          return;
        }

        try {
          recognition.start();
        } catch (error) {
          console.error("Error starting speech recognition:", error);
          Alert.alert(
            "Error",
            "Failed to start speech recognition. Please try again."
          );
        }
      } else {
        // For mobile platforms (iOS/Android)
        if (!Voice) {
          Alert.alert(
            "Development Build Required",
            "Speech-to-text on mobile requires a development build. Please create a development build or test on web."
          );
          return;
        }

        try {
          // Stop any existing recognition first and clean up listeners
          try {
            await Voice.stop();
            await Voice.cancel();
            Voice.removeAllListeners();
            // Re-initialize listeners for current component
            initializeMobileSpeechRecognition();
          } catch (stopError) {
            // Ignore errors when stopping (might not be running)
            console.log("Voice stop/cancel completed or wasn't running");
          }

          const isAvailable = await Voice.isAvailable();
          if (!isAvailable) {
            Alert.alert(
              "Speech Recognition Unavailable",
              "Speech recognition is not available on this device."
            );
            return;
          }

          // Add a small delay to ensure cleanup is complete
          setTimeout(async () => {
            try {
              await Voice.start("en-US");
            } catch (startError) {
              console.error(
                "Error starting mobile speech recognition:",
                startError
              );
              setIsListening(false);
              Alert.alert(
                "Error",
                "Failed to start speech recognition. Please try again."
              );
            }
          }, 100);
        } catch (error) {
          console.error("Error starting mobile speech recognition:", error);
          setIsListening(false);
          Alert.alert(
            "Error",
            "Failed to start speech recognition. Please try again."
          );
        }
      }
    } catch (error) {
      console.error("Speech recognition error:", error);
      setIsListening(false);
      Alert.alert("Error", "Speech recognition failed. Please try again.");
    }
  };

  const stopListening = async () => {
    try {
      if (Platform.OS === "web") {
        if (recognition && isListening) {
          recognition.stop();
        }
      } else {
        if (Voice && isListening) {
          await Voice.stop();
        }
      }
    } catch (error) {
      console.error("Error stopping speech recognition:", error);
    }
  };

  const handlePress = async () => {
    if (isListening) {
      await stopListening();
    } else {
      await startListening();
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      style={{
        opacity: disabled ? 0.5 : 1,
        padding: 4,
      }}
    >
      <Feather
        name="mic"
        size={size}
        color={micColor}
        style={{
          transform: isListening ? [{ scale: 1.2 }] : [{ scale: 1 }],
        }}
      />
    </TouchableOpacity>
  );
};

export default SpeechToText;
