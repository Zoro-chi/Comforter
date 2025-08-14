import AsyncStorage from "@react-native-async-storage/async-storage";

const ANONYMOUS_PREFS_KEY = "anonymousUserPreferences";
const ANONYMOUS_ID_KEY = "anonymousUserId";

// Save anonymous user preferences
export async function saveAnonymousPreferences(preferences: any) {
  try {
    await AsyncStorage.setItem(
      ANONYMOUS_PREFS_KEY,
      JSON.stringify(preferences)
    );
    console.log("anonymousService: saved anonymous preferences", preferences);
  } catch (e) {
    console.warn("Failed to save anonymous preferences", e);
  }
}

// Load anonymous user preferences
export async function loadAnonymousPreferences() {
  try {
    const prefs = await AsyncStorage.getItem(ANONYMOUS_PREFS_KEY);
    console.log("anonymousService: raw loaded anonymous preferences:", prefs);
    const parsed = prefs ? JSON.parse(prefs) : null;
    console.log("anonymousService: parsed anonymous preferences:", parsed);
    return prefs ? JSON.parse(prefs) : null;
  } catch (e) {
    console.warn("Failed to load anonymous preferences", e);
    return null;
  }
}

// Save anonymous user ID (Firebase UID or local UUID)
export async function saveAnonymousUserId(userId: string) {
  try {
    await AsyncStorage.setItem(ANONYMOUS_ID_KEY, userId);
    console.log("anonymousService: saved anonymous user ID:", userId);
  } catch (e) {
    console.warn("Failed to save anonymous user ID", e);
  }
}

// Load anonymous user ID
export async function loadAnonymousUserId() {
  try {
    const userId = await AsyncStorage.getItem(ANONYMOUS_ID_KEY);
    console.log("anonymousService: loaded anonymous user ID:", userId);
    return userId;
  } catch (e) {
    console.warn("Failed to load anonymous user ID", e);
    return null;
  }
}

// Clear anonymous data (if needed)
export async function clearAnonymousData() {
  try {
    await AsyncStorage.multiRemove([ANONYMOUS_PREFS_KEY, ANONYMOUS_ID_KEY]);
    console.log("anonymousService: cleared all anonymous data");
  } catch (e) {
    console.warn("Failed to clear anonymous data", e);
  }
}

// Migrate local anonymous user to Firebase anonymous user
export async function migrateToFirebaseAnonymous(firebaseUid: string) {
  try {
    // Update the stored user ID to the Firebase UID
    await saveAnonymousUserId(firebaseUid);
    console.log(
      "anonymousService: migrated to Firebase anonymous UID:",
      firebaseUid
    );
  } catch (e) {
    console.warn("Failed to migrate to Firebase anonymous", e);
  }
}
