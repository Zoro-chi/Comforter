import { useThemeColor } from "@/hooks/useThemeColor";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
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
  const isManualStop = useRef(false);
  const hasResult = useRef(false);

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
          Voice.removeAllListeners();
        } catch (error) {
          console.warn("Error cleaning up Voice:", error);
        }
      }
    };
  }, []);

  const initializeWebSpeechRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech recognition not supported in this browser");
      return;
    }

    const recognitionInstance = new SpeechRecognition();
    recognitionInstance.continuous = true; // Allow continuous speech
    recognitionInstance.interimResults = true; // Get partial results
    recognitionInstance.lang = "en-US";

    recognitionInstance.onstart = () => {
      setIsListening(true);
      hasResult.current = false;
      isManualStop.current = false;
    };

    recognitionInstance.onresult = (event: any) => {
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript && !hasResult.current) {
        hasResult.current = true;
        onResult(finalTranscript.trim());
        setIsListening(false);
        recognitionInstance.stop();
      }
    };

    recognitionInstance.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);

      // Silently handle common errors
      if (event.error === "no-speech" || event.error === "aborted") {
        console.log("Speech recognition ended naturally");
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

    let resultTimeout: ReturnType<typeof setTimeout> | null = null;
    let latestResult = "";

    try {
      Voice.removeAllListeners();

      Voice.onSpeechStart = () => {
        console.log("Speech started");
        setIsListening(true);
        hasResult.current = false;
        isManualStop.current = false;
        latestResult = "";
        if (resultTimeout) {
          clearTimeout(resultTimeout);
          resultTimeout = null;
        }
      };

      Voice.onSpeechRecognized = () => {
        console.log("Speech recognized");
      };

      Voice.onSpeechEnd = () => {
        console.log("Speech ended");
        // When speech ends naturally, send the latest result if we have one
        if (!hasResult.current && latestResult.trim().length > 0) {
          hasResult.current = true;
          onResult(latestResult.trim());
          console.log("Final result from onSpeechEnd:", latestResult.trim());
        }
        setIsListening(false);
        if (resultTimeout) {
          clearTimeout(resultTimeout);
          resultTimeout = null;
        }
      };

      Voice.onSpeechResults = (event: any) => {
        console.log("Speech results:", event.value);
        if (event.value && event.value.length > 0 && !hasResult.current) {
          latestResult = event.value[0];
          console.log("Latest result:", latestResult);

          // Clear any existing timeout
          if (resultTimeout) {
            clearTimeout(resultTimeout);
          }

          // Set a new timeout to capture the result after speech pauses
          resultTimeout = setTimeout(() => {
            if (!hasResult.current && latestResult.trim().length > 0) {
              hasResult.current = true;
              onResult(latestResult.trim());
              setIsListening(false);
              console.log("Final result sent:", latestResult.trim());
            }
          }, 1500); // Wait 1.5 seconds after last update
        }
      };

      Voice.onSpeechPartialResults = (event: any) => {
        console.log("Partial results:", event.value);
        // Store partial results but don't act on them
        if (event.value && event.value.length > 0) {
          latestResult = event.value[0];
        }
      };

      Voice.onSpeechVolumeChanged = (event: any) => {
        // Optional: could use this for visual feedback
      };

      Voice.onSpeechError = (event: any) => {
        console.error("Mobile speech recognition error:", event.error);

        // Clear timeout on error
        if (resultTimeout) {
          clearTimeout(resultTimeout);
          resultTimeout = null;
        }

        // Only set listening to false if it's a real error or manual stop
        if (isManualStop.current) {
          setIsListening(false);
          return;
        }

        // Handle specific errors
        const errorMessage = event.error?.message || "";
        const errorCode = event.error?.code;

        // Silently handle these common cases
        if (
          errorMessage.includes("No speech detected") ||
          errorMessage.includes("1110") ||
          errorCode === "recognition_fail" ||
          errorMessage.includes("already started")
        ) {
          console.log("Handled speech error silently:", errorMessage);

          // If we have a result when error occurs, use it
          if (!hasResult.current && latestResult.trim().length > 0) {
            hasResult.current = true;
            onResult(latestResult.trim());
            console.log(
              "Final result from error handler:",
              latestResult.trim()
            );
          }

          setIsListening(false);
          return;
        }

        // For serious errors, stop and show alert
        setIsListening(false);

        let alertMessage = "Speech recognition failed. Please try again.";
        switch (errorCode) {
          case "2":
            alertMessage = "Network error. Please check your connection.";
            break;
          case "9":
            alertMessage =
              "Microphone access denied. Please enable microphone permissions.";
            break;
        }

        Alert.alert("Speech Recognition Error", alertMessage);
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
          // Clean stop any existing recognition
          try {
            await Voice.stop();
            await Voice.cancel();
          } catch (stopError) {
            console.log("No existing session to stop");
          }

          // Small delay to ensure cleanup
          await new Promise((resolve) => setTimeout(resolve, 100));

          const isAvailable = await Voice.isAvailable();
          if (!isAvailable) {
            Alert.alert(
              "Speech Recognition Unavailable",
              "Speech recognition is not available on this device."
            );
            return;
          }

          // Reset flags
          hasResult.current = false;
          isManualStop.current = false;

          console.log("Starting voice recognition...");
          await Voice.start("en-US");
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
          isManualStop.current = true;
          console.log("Manually stopping voice recognition...");
          await Voice.stop();
          setIsListening(false);
        }
      }
    } catch (error) {
      console.error("Error stopping speech recognition:", error);
      setIsListening(false);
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
