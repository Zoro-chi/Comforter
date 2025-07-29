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

// VoiceManager singleton to handle global Voice instance
class VoiceManager {
  private static instance: VoiceManager;
  private currentCallback: ((text: string) => void) | null = null;
  private isInitialized = false;
  private listeners: ((isListening: boolean) => void)[] = [];
  private _isListening = false;
  private resultTimeout: ReturnType<typeof setTimeout> | null = null;
  private latestResult = "";
  private hasResult = false;
  private isManualStop = false;

  static getInstance(): VoiceManager {
    if (!VoiceManager.instance) {
      VoiceManager.instance = new VoiceManager();
    }
    return VoiceManager.instance;
  }

  addListener(callback: (isListening: boolean) => void) {
    this.listeners.push(callback);
  }

  removeListener(callback: (isListening: boolean) => void) {
    this.listeners = this.listeners.filter((listener) => listener !== callback);
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => listener(this._isListening));
  }

  get isListening() {
    return this._isListening;
  }

  private setIsListening(value: boolean) {
    this._isListening = value;
    this.notifyListeners();
  }

  initialize() {
    if (this.isInitialized || !Voice) return;

    try {
      Voice.removeAllListeners();

      Voice.onSpeechStart = () => {
        console.log("Speech started");
        this.setIsListening(true);
        this.hasResult = false;
        this.isManualStop = false;
        this.latestResult = "";
        if (this.resultTimeout) {
          clearTimeout(this.resultTimeout);
          this.resultTimeout = null;
        }
      };

      Voice.onSpeechRecognized = () => {
        console.log("Speech recognized");
      };

      Voice.onSpeechEnd = () => {
        console.log("Speech ended");
        if (
          !this.hasResult &&
          this.latestResult.trim().length > 0 &&
          this.currentCallback
        ) {
          this.hasResult = true;
          this.currentCallback(this.latestResult.trim());
          console.log(
            "Final result from onSpeechEnd:",
            this.latestResult.trim()
          );
        }
        this.setIsListening(false);
        if (this.resultTimeout) {
          clearTimeout(this.resultTimeout);
          this.resultTimeout = null;
        }
      };

      Voice.onSpeechResults = (event: any) => {
        // console.log("Speech results:", event.value);
        if (event.value && event.value.length > 0 && !this.hasResult) {
          this.latestResult = event.value[0];
          // console.log("Latest result:", this.latestResult);

          if (this.resultTimeout) {
            clearTimeout(this.resultTimeout);
          }

          this.resultTimeout = setTimeout(() => {
            if (
              !this.hasResult &&
              this.latestResult.trim().length > 0 &&
              this.currentCallback
            ) {
              this.hasResult = true;
              this.currentCallback(this.latestResult.trim());
              this.setIsListening(false);
              // console.log("Final result sent:", this.latestResult.trim());
            }
          }, 1500);
        }
      };

      Voice.onSpeechPartialResults = (event: any) => {
        // console.log("Partial results:", event.value);
        if (event.value && event.value.length > 0) {
          this.latestResult = event.value[0];
        }
      };

      Voice.onSpeechError = (event: any) => {
        console.error("Mobile speech recognition error:", event.error);

        if (this.resultTimeout) {
          clearTimeout(this.resultTimeout);
          this.resultTimeout = null;
        }

        if (this.isManualStop) {
          this.setIsListening(false);
          return;
        }

        const errorMessage = event.error?.message || "";
        const errorCode = event.error?.code;

        if (
          errorMessage.includes("No speech detected") ||
          errorMessage.includes("1110") ||
          errorCode === "recognition_fail" ||
          errorMessage.includes("already started")
        ) {
          console.log("Handled speech error silently:", errorMessage);

          if (
            !this.hasResult &&
            this.latestResult.trim().length > 0 &&
            this.currentCallback
          ) {
            this.hasResult = true;
            this.currentCallback(this.latestResult.trim());
            console.log(
              "Final result from error handler:",
              this.latestResult.trim()
            );
          }

          this.setIsListening(false);
          return;
        }

        this.setIsListening(false);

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

      this.isInitialized = true;
    } catch (error) {
      console.error("Error initializing VoiceManager:", error);
    }
  }

  async startListening(callback: (text: string) => void) {
    if (!Voice || this._isListening) return;

    this.currentCallback = callback;
    this.initialize();

    try {
      try {
        await Voice.stop();
        await Voice.cancel();
      } catch (stopError) {
        console.log("No existing session to stop");
      }

      await new Promise((resolve) => setTimeout(resolve, 100));

      const isAvailable = await Voice.isAvailable();
      if (!isAvailable) {
        throw new Error("Speech recognition not available");
      }

      this.hasResult = false;
      this.isManualStop = false;

      console.log("Starting voice recognition...");
      await Voice.start("en-US");
    } catch (error) {
      console.error("Error starting voice recognition:", error);
      this.setIsListening(false);
      throw error;
    }
  }

  async stopListening() {
    if (!Voice || !this._isListening) return;

    try {
      this.isManualStop = true;
      console.log("Manually stopping voice recognition...");
      await Voice.stop();
      this.setIsListening(false);
    } catch (error) {
      console.error("Error stopping voice recognition:", error);
      this.setIsListening(false);
    }
  }

  cleanup() {
    if (Voice) {
      try {
        Voice.stop();
        Voice.cancel();
        Voice.removeAllListeners();
      } catch (error) {
        console.warn("Error cleaning up Voice:", error);
      }
    }
    this.currentCallback = null;
    this.listeners = [];
    this.isInitialized = false;
  }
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
  const voiceManager = VoiceManager.getInstance();

  const micColor = color || (isListening ? primaryColor : iconColor);

  useEffect(() => {
    if (Platform.OS === "web") {
      initializeWebSpeechRecognition();
    } else {
      // For mobile, add listener to VoiceManager
      const handleListeningChange = (listening: boolean) => {
        setIsListening(listening);
      };
      voiceManager.addListener(handleListeningChange);
      setIsListening(voiceManager.isListening);

      return () => {
        voiceManager.removeListener(handleListeningChange);
      };
    }

    return () => {
      if (recognition) {
        recognition.stop();
      }
      if (Platform.OS !== "web") {
        // Don't cleanup VoiceManager here as it's shared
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
    };

    recognitionInstance.onresult = (event: any) => {
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript) {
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
        // For mobile platforms, use VoiceManager
        if (!Voice) {
          Alert.alert(
            "Development Build Required",
            "Speech-to-text on mobile requires a development build. Please create a development build or test on web."
          );
          return;
        }

        try {
          await voiceManager.startListening(onResult);
        } catch (error) {
          console.error("Error starting mobile speech recognition:", error);
          Alert.alert(
            "Error",
            "Failed to start speech recognition. Please try again."
          );
        }
      }
    } catch (error) {
      console.error("Speech recognition error:", error);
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
        await voiceManager.stopListening();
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
