export interface Verse {
  num: number;
  text: string;
}

export interface TTSSettings {
  rate: number; // 0.5 to 2.0
  pitch: number; // 0.5 to 2.0
  voice?: string;
}

export interface TTSState {
  isPlaying: boolean;
  isPaused: boolean;
  currentVerseIndex: number;
  currentVerseNum: number | null;
  queue: Verse[];
  settings: TTSSettings;
}

export interface TTSContextValue {
  // State
  isPlaying: boolean;
  isPaused: boolean;
  currentVerseNum: number | null;
  currentVerseIndex: number;
  queue: Verse[];
  settings: TTSSettings;

  // Actions
  play: (verses: Verse[], startIndex?: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  next: () => void;
  prev: () => void;
  skipToVerse: (verseIndex: number) => void;

  // Settings
  setRate: (rate: number) => void;
  setPitch: (pitch: number) => void;
  setVoice: (voice: string) => void;

  // Utils
  getAvailableVoices: () => Promise<any[]>;
  isAvailable: () => Promise<boolean>;
}
