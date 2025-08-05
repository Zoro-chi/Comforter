// Simple local prayer service for saving verses to prayers
import AsyncStorage from "@react-native-async-storage/async-storage";

const PRAYER_KEY = "saved_prayers";

export async function saveVerseToPrayers(verse: {
  num: number;
  text: string;
  book: string;
  chapter: number;
}) {
  try {
    const existing = await AsyncStorage.getItem(PRAYER_KEY);
    const prayers = existing ? JSON.parse(existing) : [];
    prayers.push(verse);
    await AsyncStorage.setItem(PRAYER_KEY, JSON.stringify(prayers));
    return true;
  } catch (e) {
    return false;
  }
}

export async function getSavedPrayers() {
  try {
    const existing = await AsyncStorage.getItem(PRAYER_KEY);
    return existing ? JSON.parse(existing) : [];
  } catch (e) {
    return [];
  }
}
