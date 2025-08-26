import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
} from "react";
// Lazy-load expo-speech to avoid crashing on iOS when the native module
// isn't available (Expo Go). We'll load it on first use.
let Speech: any = null;
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform, NativeModules } from "react-native";
import { Verse, TTSContextValue, TTSSettings, TTSState } from "@/types/tts";

const TTS_SETTINGS_KEY = "tts_settings";

const defaultSettings: TTSSettings = {
  rate: 1.0,
  pitch: 1.0,
  voice: undefined,
};

// Load expo-speech dynamically. Returns true if the module is available
// and exposes the expected methods.
const ensureSpeechLoaded = async (): Promise<boolean> => {
  try {
    if (!Speech) {
      console.log("[TTS] Platform:", Platform.OS);
      console.log("[TTS] Attempting to import expo-speech...");

      // Check native modules first on iOS for better debugging
      if (Platform.OS === "ios") {
        console.log("[TTS] iOS detected - checking native modules...");
        console.log("[TTS] NativeModules object:", typeof NativeModules);
        console.log(
          "[TTS] Available native modules:",
          Object.keys(NativeModules || {}).length
        );
        console.log(
          "[TTS] ExpoSpeech module present:",
          !!NativeModules?.ExpoSpeech
        );

        if (!NativeModules?.ExpoSpeech) {
          console.warn(
            "[TTS] ExpoSpeech native module not found on iOS - TTS unavailable"
          );
          console.warn(
            "[TTS] This typically happens in Expo Go or when expo-speech is not properly installed"
          );
          return false;
        }
        console.log("[TTS] Native module found, proceeding with import...");
      }

      // Try to import the module
      try {
        console.log("[TTS] Importing expo-speech module...");
        const mod = await import("expo-speech");
        Speech = (mod && mod.default) || mod;
        console.log("[TTS] Import result:", {
          module: !!mod,
          hasDefault: !!(mod && mod.default),
          speech: !!Speech,
          type: typeof Speech,
        });
      } catch (importError) {
        console.error("[TTS] Import failed:", importError);
        console.error("[TTS] Error details:", {
          message: (importError as any)?.message || "Unknown error",
          stack:
            (importError as any)?.stack?.split("\n").slice(0, 3).join("\n") ||
            "No stack trace",
        });

        // Additional debugging for different error types
        const errorMessage = (importError as any)?.message || "";
        if (errorMessage.includes("Cannot find native module")) {
          console.warn(
            "[TTS] Native module not found - running in Expo Go or module not installed"
          );
        } else if (errorMessage.includes("null is not an object")) {
          console.warn(
            "[TTS] Native module exists but not properly initialized"
          );
        }

        return false;
      }
    }

    // Validate the imported module
    console.log("[TTS] Validating Speech object...");
    const hasSpeakMethod = Speech && typeof Speech.speak === "function";
    const hasStopMethod = Speech && typeof Speech.stop === "function";
    const hasGetVoicesMethod =
      Speech && typeof Speech.getAvailableVoicesAsync === "function";

    console.log("[TTS] Method availability:", {
      speak: hasSpeakMethod,
      stop: hasStopMethod,
      getVoices: hasGetVoicesMethod,
      allMethods: Object.keys(Speech || {}),
    });

    const isFullyAvailable = hasSpeakMethod && hasStopMethod;

    if (isFullyAvailable) {
      console.log("[TTS] ✅ Speech module fully loaded and ready");
    } else {
      console.warn(
        "[TTS] ⚠️ Speech module partially loaded - some methods missing"
      );
    }

    return isFullyAvailable;
  } catch (error) {
    console.error("[TTS] Unexpected error during Speech loading:", error);
    console.error(
      "[TTS] Error type:",
      (error as any)?.constructor?.name || "Unknown"
    );
    Speech = null;
    return false;
  }
};

// Synchronous availability check (best-effort). If the module hasn't been
// loaded yet this may return false on iOS until `ensureSpeechLoaded` runs.
const isSpeechAvailable = (): boolean => {
  try {
    if (Platform.OS === "ios") {
      return Speech && typeof Speech.speak === "function";
    }
    return true;
  } catch (error) {
    console.warn("Speech module not available:", error);
    return false;
  }
};

const TtsContext = createContext<TTSContextValue | null>(null);

export const TtsProvider = ({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement => {
  const [state, setState] = useState<TTSState>({
    isPlaying: false,
    isPaused: false,
    currentVerseIndex: 0,
    currentVerseNum: null,
    queue: [],
    settings: defaultSettings,
  });

  const playbackRef = useRef({
    shouldStop: false,
    currentSpeechPromise: null as Promise<void> | null,
    currentQueue: [] as Verse[],
    pausedAtVerse: -1, // Track which verse we paused at
    isManuallyPaused: false, // Track if user explicitly paused
  });

  // Load settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const saved = await AsyncStorage.getItem(TTS_SETTINGS_KEY);
        if (saved) {
          const settings = JSON.parse(saved);
          setState((prev) => ({
            ...prev,
            settings: { ...defaultSettings, ...settings },
          }));
        }
      } catch (error) {
        console.error("[TTS] Failed to load settings:", error);
      }
    };

    loadSettings();
  }, []);

  // Save settings when they change
  const saveSettings = async (newSettings: TTSSettings) => {
    try {
      await AsyncStorage.setItem(TTS_SETTINGS_KEY, JSON.stringify(newSettings));
    } catch (error) {
      console.error("[TTS] Failed to save settings:", error);
    }
  };

  const speakVerse = async (verse: Verse): Promise<void> => {
    const available = await ensureSpeechLoaded();
    if (!available) {
      console.warn("[TTS] Speech not available on this platform");
      return Promise.resolve();
    }

    return new Promise<void>((resolve, reject) => {
      try {
        // const utterance = `Verse ${verse.num}. ${verse.text}`;
        const utterance = `${verse.text}`;

        Speech.speak(utterance, {
          rate: state.settings.rate,
          pitch: state.settings.pitch,
          voice: state.settings.voice,
          onDone: () => {
            console.log(`[TTS] Finished speaking verse ${verse.num}`);
            resolve();
          },
          onError: (error: any) => {
            console.error(`[TTS] Error speaking verse ${verse.num}:`, error);
            resolve(); // Resolve anyway to continue playbook
          },
          onStopped: () => {
            console.log(`[TTS] Stopped speaking verse ${verse.num}`);
            resolve();
          },
        });
      } catch (error) {
        console.error(
          `[TTS] Failed to start speaking verse ${verse.num}:`,
          error
        );
        resolve();
      }
    });
  };

  // Helper function to safely call Speech methods
  const safeSpeechStop = () => {
    try {
      if (isSpeechAvailable()) {
        Speech.stop();
      }
    } catch (error) {
      console.warn("[TTS] Error stopping speech:", error);
    }
  };

  const runQueue = async (startIndex = 0) => {
    console.log(`[TTS] Starting playback from index ${startIndex}`);
    playbackRef.current.shouldStop = false;
    playbackRef.current.isManuallyPaused = false;

    // Use the ref queue to avoid closure issues
    const currentQueue = playbackRef.current.currentQueue;

    if (currentQueue.length === 0) {
      console.log("[TTS] No verses in queue to play");
      return;
    }

    setState((prev) => ({
      ...prev,
      isPlaying: true,
      isPaused: false,
      currentVerseIndex: startIndex,
      currentVerseNum: currentQueue[startIndex]?.num || null,
    }));

    for (let i = startIndex; i < currentQueue.length; i++) {
      if (playbackRef.current.shouldStop) {
        console.log("[TTS] Playback stopped");
        break;
      }

      const verse = currentQueue[i];
      setState((prev) => ({
        ...prev,
        currentVerseIndex: i,
        currentVerseNum: verse.num,
      }));

      console.log(
        `[TTS] Speaking verse ${verse.num}: "${verse.text.substring(0, 50)}..."`
      );

      // Store the current speech promise for potential cancellation
      const speechPromise = speakVerse(verse);
      playbackRef.current.currentSpeechPromise = speechPromise;

      await speechPromise;

      if (playbackRef.current.shouldStop) {
        // Check if this was a manual pause
        if (playbackRef.current.isManuallyPaused) {
          playbackRef.current.pausedAtVerse = i;
          console.log(`[TTS] Paused at verse ${i}`);
        }
        break;
      }
    }

    // Playback finished or stopped
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isPaused: playbackRef.current.isManuallyPaused,
      currentVerseNum: playbackRef.current.shouldStop
        ? prev.currentVerseNum
        : null,
    }));

    playbackRef.current.currentSpeechPromise = null;
    console.log("[TTS] Playback completed");
  };

  const play = async (verses: Verse[], startIndex = 0) => {
    console.log(
      `[TTS] Play requested with ${verses.length} verses, starting at ${startIndex}`
    );

    // Check if TTS is available before attempting playback
    const ttsAvailable = await ensureSpeechLoaded();
    if (!ttsAvailable) {
      console.warn("[TTS] TTS not available - cannot start playback");
      // On iOS, this is likely due to running in Expo Go
      if (Platform.OS === "ios") {
        console.warn("[TTS] iOS TTS unavailable - likely Expo Go environment");
      }
      return; // Early return - don't start playback
    }

    console.log("[TTS] TTS availability confirmed - starting playback");

    // Stop any current playback
    stop();

    // Store queue in ref to avoid closure issues
    playbackRef.current.currentQueue = verses;

    // Set the state queue as well for UI
    setState((prev) => ({
      ...prev,
      queue: verses,
      currentVerseIndex: startIndex,
      currentVerseNum: verses[startIndex]?.num || null,
    }));

    // Start playback immediately
    runQueue(startIndex);
  };

  const pause = () => {
    console.log("[TTS] Manual pause requested");
    playbackRef.current.shouldStop = true;
    playbackRef.current.isManuallyPaused = true;
    playbackRef.current.pausedAtVerse = state.currentVerseIndex;
    safeSpeechStop();

    // Mark state as paused for UI
    setState((prev) => ({ ...prev, isPlaying: false, isPaused: true }));
  };

  const resume = () => {
    console.log("[TTS] Resume requested");

    setState((prev) => {
      // Check if we're actually paused and have content to resume
      if (prev.isPaused && playbackRef.current.currentQueue.length > 0) {
        // Resume from current verse index (where we paused)
        const resumeIndex = prev.currentVerseIndex;
        console.log(`[TTS] Resuming from verse index ${resumeIndex}`);

        setTimeout(() => {
          runQueue(resumeIndex);
        }, 100);
      }
      return prev;
    });
  };

  const stop = () => {
    console.log("[TTS] Stop requested");
    playbackRef.current.shouldStop = true;
    playbackRef.current.isManuallyPaused = false;
    playbackRef.current.pausedAtVerse = -1;
    safeSpeechStop();

    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isPaused: false,
      currentVerseIndex: 0,
      currentVerseNum: null,
      queue: [],
    }));

    // Clear the ref queue as well
    playbackRef.current.currentQueue = [];
    playbackRef.current.currentSpeechPromise = null;
  };

  const next = () => {
    console.log("[TTS] Next verse requested");
    if (playbackRef.current.currentQueue.length === 0) return;

    const nextIndex = Math.min(
      state.currentVerseIndex + 1,
      playbackRef.current.currentQueue.length - 1
    );

    // Stop current speech
    playbackRef.current.shouldStop = true;
    safeSpeechStop();

    if (nextIndex < playbackRef.current.currentQueue.length) {
      setTimeout(() => {
        runQueue(nextIndex);
      }, 200); // Small delay to ensure stop completes
    }
  };

  const prev = () => {
    console.log("[TTS] Previous verse requested");
    if (state.queue.length === 0) return;

    const prevIndex = Math.max(0, state.currentVerseIndex - 1);

    // Stop current speech
    playbackRef.current.shouldStop = true;
    safeSpeechStop();

    setTimeout(() => {
      runQueue(prevIndex);
    }, 200); // Small delay to ensure stop completes
  };

  const skipToVerse = (verseIndex: number) => {
    console.log(`[TTS] Skip to verse index ${verseIndex} requested`);
    if (verseIndex < 0 || verseIndex >= playbackRef.current.currentQueue.length)
      return;

    // Stop current speech
    playbackRef.current.shouldStop = true;
    safeSpeechStop();

    setTimeout(() => {
      runQueue(verseIndex);
    }, 200); // Small delay to ensure stop completes
  };

  const setRate = (rate: number) => {
    const clampedRate = Math.max(0.5, Math.min(2.0, rate));
    const newSettings = { ...state.settings, rate: clampedRate };
    setState((prev) => ({ ...prev, settings: newSettings }));
    saveSettings(newSettings);
  };

  const setPitch = (pitch: number) => {
    const clampedPitch = Math.max(0.5, Math.min(2.0, pitch));
    const newSettings = { ...state.settings, pitch: clampedPitch };
    setState((prev) => ({ ...prev, settings: newSettings }));
    saveSettings(newSettings);
  };

  const setVoice = (voice: string) => {
    const newSettings = { ...state.settings, voice };
    setState((prev) => ({ ...prev, settings: newSettings }));
    saveSettings(newSettings);
  };

  const getAvailableVoices = async () => {
    try {
      const available = await ensureSpeechLoaded();
      if (!available) {
        console.warn(
          "[TTS] Speech not available, returning empty voices array"
        );
        return [];
      }
      const voices = await Speech.getAvailableVoicesAsync();
      return voices || [];
    } catch (error) {
      console.error("[TTS] Failed to get available voices:", error);
      return [];
    }
  };

  const isAvailable = async (): Promise<boolean> => {
    return await ensureSpeechLoaded();
  };

  const contextValue: TTSContextValue = {
    // State
    isPlaying: state.isPlaying,
    isPaused: state.isPaused,
    currentVerseNum: state.currentVerseNum,
    currentVerseIndex: state.currentVerseIndex,
    queue: state.queue,
    settings: state.settings,

    // Actions
    play,
    pause,
    resume,
    stop,
    next,
    prev,
    skipToVerse,

    // Settings
    setRate,
    setPitch,
    setVoice,

    // Utils
    getAvailableVoices,
    isAvailable,
  };

  return (
    <TtsContext.Provider value={contextValue}>{children}</TtsContext.Provider>
  );
};

export const useTTS = (): TTSContextValue => {
  const context = useContext(TtsContext);
  if (!context) {
    throw new Error("useTTS must be used within a TtsProvider");
  }
  return context;
};
