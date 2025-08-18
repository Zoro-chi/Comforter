// Simple local prayer service for saving verses to prayers
import AsyncStorage from "@react-native-async-storage/async-storage";

const PRAYER_KEY = "saved_prayers";

export interface SavedVerse {
  num: number;
  text: string;
  book: string;
  chapter: number;
  savedAt?: string;
}

export interface SaveResult {
  success: boolean;
  alreadyExists?: boolean;
  message?: string;
}

export async function saveVerseToPrayers(
  verse: SavedVerse
): Promise<SaveResult> {
  try {
    const existing = await AsyncStorage.getItem(PRAYER_KEY);
    const prayers: SavedVerse[] = existing ? JSON.parse(existing) : [];

    // Check if verse already exists
    const isDuplicate = prayers.some(
      (prayer) =>
        prayer.book === verse.book &&
        prayer.chapter === verse.chapter &&
        prayer.num === verse.num
    );

    if (isDuplicate) {
      return {
        success: false,
        alreadyExists: true,
        message: "This verse is already saved to your prayers",
      };
    }

    // Add timestamp and save
    const verseWithTimestamp = {
      ...verse,
      savedAt: new Date().toISOString(),
    };

    prayers.push(verseWithTimestamp);
    await AsyncStorage.setItem(PRAYER_KEY, JSON.stringify(prayers));

    return {
      success: true,
      message: "Verse saved to prayers successfully",
    };
  } catch (e) {
    return {
      success: false,
      message: "Failed to save verse. Please try again.",
    };
  }
}

export async function getSavedPrayers(): Promise<SavedVerse[]> {
  try {
    const existing = await AsyncStorage.getItem(PRAYER_KEY);
    return existing ? JSON.parse(existing) : [];
  } catch (e) {
    return [];
  }
}
