import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "@/config/firebase";
import { authApiService } from "./authApiService";
import { userService } from "./userService";

// Simple event emitter for preference updates
class PreferenceEventEmitter {
  private listeners: (() => void)[] = [];

  subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  emit() {
    this.listeners.forEach((listener) => listener());
  }
}

export const preferenceEventEmitter = new PreferenceEventEmitter();

// Storage keys for different data types
const STORAGE_KEYS = {
  USER_PROFILE: "userProfile",
  SPIRITUAL_PREFERENCES: "spiritualPreferences",
  ONBOARDING_DATA: "onboardingData",
  USER_PREFERENCES: "userPreferences",
  SYNC_METADATA: "syncMetadata",
  PENDING_SYNC: "pendingSync",
} as const;

// Types for comprehensive user data
export interface UserProfileData {
  name?: string;
  age?: string;
  gender?: string;
  nickname?: string;
  email?: string;
  firebaseUid?: string;
  isAnonymous: boolean;
  authMethod?: "email" | "google" | "facebook" | "instagram" | "anonymous";
}

export interface SpiritualPreferencesData {
  tradition?: string;
  scriptureVersion?: string;
  communicationStyle?: string;
  contentFocus?: string[];
  interests?: string[];
}

export interface UserPreferencesData {
  themePreference?: string;
  notificationsEnabled?: boolean;
  language?: string;
  fontSize?: string;
  [key: string]: any;
}

export interface SyncMetadata {
  lastSyncTime: string;
  lastBackendSyncTime?: string;
  pendingChanges: boolean;
  syncErrors: string[];
  isOnline: boolean;
}

export interface ComprehensiveUserData {
  profile: UserProfileData;
  spiritualPreferences: SpiritualPreferencesData;
  userPreferences: UserPreferencesData;
  metadata: SyncMetadata;
}

class UserDataSyncService {
  private isOnline = true;
  private syncInProgress = false;

  /**
   * Initialize the service and perform initial data load
   */
  async initialize(): Promise<ComprehensiveUserData> {
    console.log("UserDataSyncService: Initializing...");

    try {
      // Load all data from localStorage
      const localData = await this.loadAllLocalData();

      // If user is authenticated, attempt to sync with backend
      const currentUser = auth.currentUser;
      if (currentUser && !currentUser.isAnonymous) {
        try {
          await this.syncWithBackend();
        } catch (error) {
          console.warn(
            "UserDataSyncService: Initial backend sync failed, using local data",
            error
          );
        }
      }

      return localData;
    } catch (error) {
      console.error("UserDataSyncService: Initialization failed", error);
      throw error;
    }
  }

  /**
   * Save user profile data with automatic sync
   */
  async saveUserProfile(profileData: Partial<UserProfileData>): Promise<void> {
    console.log("UserDataSyncService: Saving user profile", profileData);

    try {
      // Load current profile
      const currentProfile = await this.loadUserProfile();
      const updatedProfile = { ...currentProfile, ...profileData };

      // Save to localStorage
      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_PROFILE,
        JSON.stringify(updatedProfile)
      );

      // Mark as pending sync
      await this.markPendingSync();

      // Attempt backend sync if authenticated
      await this.attemptBackendSync();

      // Emit preference change event
      preferenceEventEmitter.emit();

      console.log("UserDataSyncService: User profile saved successfully");
    } catch (error) {
      console.error("UserDataSyncService: Failed to save user profile", error);
      throw error;
    }
  }

  /**
   * Save spiritual preferences with automatic sync
   */
  async saveSpiritualPreferences(
    preferences: Partial<SpiritualPreferencesData>
  ): Promise<void> {
    console.log(
      "UserDataSyncService: Saving spiritual preferences",
      preferences
    );

    try {
      // Load current preferences
      const currentPrefs = await this.loadSpiritualPreferences();
      const updatedPrefs = { ...currentPrefs, ...preferences };

      // Save to localStorage
      await AsyncStorage.setItem(
        STORAGE_KEYS.SPIRITUAL_PREFERENCES,
        JSON.stringify(updatedPrefs)
      );

      // Mark as pending sync
      await this.markPendingSync();

      // Attempt backend sync if authenticated
      await this.attemptBackendSync();

      // Emit preference change event
      preferenceEventEmitter.emit();

      console.log(
        "UserDataSyncService: Spiritual preferences saved successfully"
      );
    } catch (error) {
      console.error(
        "UserDataSyncService: Failed to save spiritual preferences",
        error
      );
      throw error;
    }
  }

  /**
   * Save user preferences with automatic sync
   */
  async saveUserPreferences(
    preferences: Partial<UserPreferencesData>
  ): Promise<void> {
    console.log("UserDataSyncService: Saving user preferences", preferences);

    try {
      // Load current preferences
      const currentPrefs = await this.loadUserPreferences();
      const updatedPrefs = { ...currentPrefs, ...preferences };

      // Save to localStorage
      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_PREFERENCES,
        JSON.stringify(updatedPrefs)
      );

      // Mark as pending sync
      await this.markPendingSync();

      // Attempt backend sync if authenticated
      await this.attemptBackendSync();

      // Emit preference change event
      preferenceEventEmitter.emit();

      console.log("UserDataSyncService: User preferences saved successfully");
    } catch (error) {
      console.error(
        "UserDataSyncService: Failed to save user preferences",
        error
      );
      throw error;
    }
  }

  /**
   * Save complete onboarding data
   */
  async saveOnboardingData(onboardingData: {
    userProfile: UserProfileData;
    spiritualPreferences: SpiritualPreferencesData;
    isAnonymous: boolean;
    authMethod?: string;
  }): Promise<void> {
    console.log("UserDataSyncService: Saving complete onboarding data");

    try {
      // Save each data type separately for better granular access
      await this.saveUserProfile(onboardingData.userProfile);
      await this.saveSpiritualPreferences(onboardingData.spiritualPreferences);

      // Save the complete onboarding data as well
      const completeData = {
        ...onboardingData,
        onboardingCompleted: true,
        onboardingCompletedAt: new Date().toISOString(),
      };

      await AsyncStorage.setItem(
        STORAGE_KEYS.ONBOARDING_DATA,
        JSON.stringify(completeData)
      );

      console.log("UserDataSyncService: Onboarding data saved successfully");
    } catch (error) {
      console.error(
        "UserDataSyncService: Failed to save onboarding data",
        error
      );
      throw error;
    }
  }

  /**
   * Load user profile from localStorage
   */
  async loadUserProfile(): Promise<UserProfileData> {
    try {
      const profileJson = await AsyncStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      return profileJson ? JSON.parse(profileJson) : { isAnonymous: true };
    } catch (error) {
      console.warn("UserDataSyncService: Failed to load user profile", error);
      return { isAnonymous: true };
    }
  }

  /**
   * Load spiritual preferences from localStorage
   */
  async loadSpiritualPreferences(): Promise<SpiritualPreferencesData> {
    try {
      const prefsJson = await AsyncStorage.getItem(
        STORAGE_KEYS.SPIRITUAL_PREFERENCES
      );
      return prefsJson ? JSON.parse(prefsJson) : {};
    } catch (error) {
      console.warn(
        "UserDataSyncService: Failed to load spiritual preferences",
        error
      );
      return {};
    }
  }

  /**
   * Load user preferences from localStorage
   */
  async loadUserPreferences(): Promise<UserPreferencesData> {
    try {
      const prefsJson = await AsyncStorage.getItem(
        STORAGE_KEYS.USER_PREFERENCES
      );
      return prefsJson ? JSON.parse(prefsJson) : {};
    } catch (error) {
      console.warn(
        "UserDataSyncService: Failed to load user preferences",
        error
      );
      return {};
    }
  }

  /**
   * Load anonymous user preferences from localStorage (legacy support)
   */
  async loadAnonymousUserPreferences(): Promise<UserPreferencesData> {
    try {
      const anonymousPrefsJson = await AsyncStorage.getItem(
        "anonymousUserPreferences"
      );
      return anonymousPrefsJson ? JSON.parse(anonymousPrefsJson) : {};
    } catch (error) {
      console.warn(
        "UserDataSyncService: Failed to load anonymous user preferences",
        error
      );
      return {};
    }
  }

  /**
   * Load all user data from localStorage
   */
  async loadAllLocalData(): Promise<ComprehensiveUserData> {
    try {
      const [profile, spiritualPrefs, userPrefs, anonymousPrefs, metadata] =
        await Promise.all([
          this.loadUserProfile(),
          this.loadSpiritualPreferences(),
          this.loadUserPreferences(),
          this.loadAnonymousUserPreferences(),
          this.loadSyncMetadata(),
        ]);

      // Merge anonymous preferences with regular user preferences
      const mergedUserPreferences = {
        ...userPrefs,
        ...anonymousPrefs,
      };

      return {
        profile,
        spiritualPreferences: spiritualPrefs,
        userPreferences: mergedUserPreferences,
        metadata,
      };
    } catch (error) {
      console.error("UserDataSyncService: Failed to load local data", error);
      throw error;
    }
  }

  /**
   * Sync all data with backend (for authenticated users)
   */
  async syncWithBackend(): Promise<void> {
    if (this.syncInProgress) {
      console.log("UserDataSyncService: Sync already in progress, skipping");
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      console.log(
        "UserDataSyncService: No user authenticated, skipping backend sync"
      );
      return;
    }

    this.syncInProgress = true;

    try {
      console.log("UserDataSyncService: Starting backend sync");

      // Load all local data
      const localData = await this.loadAllLocalData();

      // Combine all data for backend
      const backendData = {
        preferences: {
          userProfile: localData.profile,
          spiritualPreferences: localData.spiritualPreferences,
          userPreferences: localData.userPreferences,
          syncTimestamp: new Date().toISOString(),
        },
      };

      // Send to backend
      await authApiService.updateUserPreferences(backendData);

      // Update sync metadata
      await this.updateSyncMetadata({
        lastSyncTime: new Date().toISOString(),
        lastBackendSyncTime: new Date().toISOString(),
        pendingChanges: false,
        syncErrors: [],
        isOnline: true,
      });

      console.log("UserDataSyncService: Backend sync completed successfully");
    } catch (error) {
      console.error("UserDataSyncService: Backend sync failed", error);

      // Update metadata with error
      await this.updateSyncMetadata({
        syncErrors: [
          error instanceof Error ? error.message : "Unknown sync error",
        ],
        isOnline: false,
      });

      throw error;
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Migrate anonymous user data when they authenticate
   */
  async migrateAnonymousUserData(newFirebaseUid: string): Promise<void> {
    console.log(
      "UserDataSyncService: Migrating anonymous user data for new UID:",
      newFirebaseUid
    );

    try {
      // Load all current local data
      const localData = await this.loadAllLocalData();

      // Update profile with new UID and auth status
      const updatedProfile = {
        ...localData.profile,
        firebaseUid: newFirebaseUid,
        isAnonymous: false,
      };

      // Save updated profile
      await this.saveUserProfile(updatedProfile);

      // Force a backend sync with the migrated data
      await this.syncWithBackend();

      console.log("UserDataSyncService: Anonymous user migration completed");
    } catch (error) {
      console.error(
        "UserDataSyncService: Failed to migrate anonymous user data",
        error
      );
      throw error;
    }
  }

  /**
   * Clear all user data (for logout)
   */
  async clearAllUserData(): Promise<void> {
    console.log("UserDataSyncService: Clearing all user data");

    try {
      const keys = Object.values(STORAGE_KEYS);
      await AsyncStorage.multiRemove(keys);
      console.log("UserDataSyncService: All user data cleared");
    } catch (error) {
      console.error("UserDataSyncService: Failed to clear user data", error);
      throw error;
    }
  }

  /**
   * Get pending sync status
   */
  async hasPendingChanges(): Promise<boolean> {
    try {
      const metadata = await this.loadSyncMetadata();
      return metadata.pendingChanges;
    } catch (error) {
      console.warn(
        "UserDataSyncService: Failed to check pending changes",
        error
      );
      return false;
    }
  }

  /**
   * Retry failed synchronization
   */
  async retrySync(): Promise<void> {
    console.log("UserDataSyncService: Retrying failed sync");
    await this.syncWithBackend();
  }

  // Private helper methods

  private async loadSyncMetadata(): Promise<SyncMetadata> {
    try {
      const metadataJson = await AsyncStorage.getItem(
        STORAGE_KEYS.SYNC_METADATA
      );
      return metadataJson
        ? JSON.parse(metadataJson)
        : {
            lastSyncTime: new Date().toISOString(),
            pendingChanges: false,
            syncErrors: [],
            isOnline: true,
          };
    } catch (error) {
      console.warn("UserDataSyncService: Failed to load sync metadata", error);
      return {
        lastSyncTime: new Date().toISOString(),
        pendingChanges: false,
        syncErrors: [],
        isOnline: true,
      };
    }
  }

  private async updateSyncMetadata(
    updates: Partial<SyncMetadata>
  ): Promise<void> {
    try {
      const currentMetadata = await this.loadSyncMetadata();
      const updatedMetadata = { ...currentMetadata, ...updates };
      await AsyncStorage.setItem(
        STORAGE_KEYS.SYNC_METADATA,
        JSON.stringify(updatedMetadata)
      );
    } catch (error) {
      console.warn(
        "UserDataSyncService: Failed to update sync metadata",
        error
      );
    }
  }

  private async markPendingSync(): Promise<void> {
    await this.updateSyncMetadata({
      pendingChanges: true,
      lastSyncTime: new Date().toISOString(),
    });
  }

  private async attemptBackendSync(): Promise<void> {
    const currentUser = auth.currentUser;
    if (currentUser) {
      // For anonymous users, only sync if they have meaningful preferences data
      if (currentUser.isAnonymous) {
        const localData = await this.loadAllLocalData();
        const hasPreferencesData =
          (localData.spiritualPreferences &&
            Object.keys(localData.spiritualPreferences).length > 0) ||
          (localData.userPreferences &&
            Object.keys(localData.userPreferences).length > 0);

        if (!hasPreferencesData) {
          console.log(
            "UserDataSyncService: Skipping sync for anonymous user with no preferences data"
          );
          return;
        }
      }

      try {
        await this.syncWithBackend();
      } catch (error) {
        console.warn(
          "UserDataSyncService: Background sync failed, will retry later",
          error
        );
      }
    }
  }
}

export const userDataSyncService = new UserDataSyncService();
