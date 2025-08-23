import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/contexts/AuthContext";
import { loadAnonymousPreferences } from "@/services/anonymousService";
import { preferenceEventEmitter } from "@/services/userDataSyncService";

export default function useDisplayName(): string {
  const { user } = useAuth();

  // Initialize from user preferences if available
  const initial = (() => {
    const profile = (user?.preferences as any)?.userProfile || {};
    return (
      profile.name || profile.nickname || (user?.name as string) || "Friend"
    );
  })();

  const [displayName, setDisplayName] = useState<string>(initial);

  useEffect(() => {
    let mounted = true;

    // Try to eagerly load anonymous preferences or saved user from AsyncStorage
    // so we don't show the generic fallback ('Friend') on cold reloads while
    // the AuthContext restores the user asynchronously.
    (async () => {
      try {
        // Prefer anonymous local preferences if present
        const anonPrefs = await loadAnonymousPreferences();
        const anonProfile = (anonPrefs as any)?.userProfile;
        const anonName = anonProfile?.name || anonProfile?.nickname;
        if (mounted && anonName) {
          setDisplayName(anonName);
          return;
        }

        // Fallback: try to read the persisted 'user' object saved by AuthContext
        const raw = await AsyncStorage.getItem("user");
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            const prefs =
              (parsed.preferences as any) || parsed.userProfile || {};
            const savedName =
              prefs?.userProfile?.name ||
              prefs?.userProfile?.nickname ||
              prefs?.name ||
              parsed.name ||
              parsed.userProfile?.name ||
              parsed.userProfile?.nickname;
            if (mounted && savedName) {
              setDisplayName(savedName);
            }
          } catch (e) {
            // ignore JSON parse errors
          }
        }
      } catch (e) {
        // ignore storage errors
      }
    })();

    // Update from user (sync with backend or auth changes)
    const profile = (user?.preferences as any)?.userProfile || {};
    const nameFromProfile =
      profile.name || profile.nickname || (user?.name as string);
    if (nameFromProfile) {
      setDisplayName(nameFromProfile);
    } else if (!user) {
      setDisplayName("Friend");
    }

    // If this is an anonymous user, prefer locally stored anonymous preferences
    if (user && (user as any).anonUserId) {
      (async () => {
        try {
          const anonPrefs = await loadAnonymousPreferences();
          const anonProfile = (anonPrefs as any)?.userProfile;
          const anonName = anonProfile?.name || anonProfile?.nickname;
          if (mounted && anonName) {
            setDisplayName(anonName);
          }
        } catch (e) {
          // ignore errors
        }
      })();
    }

    return () => {
      mounted = false;
    };
  }, [user]);

  // Also refresh when preferences/user data are saved by the sync service
  useEffect(() => {
    const unsubscribe = preferenceEventEmitter.subscribe(() => {
      // Re-run the same resolution logic (read AsyncStorage and user)
      (async () => {
        try {
          // Try anonymous prefs first
          const anonPrefs = await loadAnonymousPreferences();
          const anonProfile = (anonPrefs as any)?.userProfile;
          const anonName = anonProfile?.name || anonProfile?.nickname;
          if (anonName) {
            setDisplayName(anonName);
            return;
          }

          // Try persisted user object
          const raw = await AsyncStorage.getItem("user");
          if (raw) {
            const parsed = JSON.parse(raw);
            const prefs =
              (parsed.preferences as any) || parsed.userProfile || {};
            const savedName =
              prefs?.userProfile?.name ||
              prefs?.userProfile?.nickname ||
              prefs?.name ||
              parsed.name ||
              parsed.userProfile?.name ||
              parsed.userProfile?.nickname;
            if (savedName) {
              setDisplayName(savedName);
              return;
            }
          }

          // Fallback to user object if available
          const profile = (user?.preferences as any)?.userProfile || {};
          const nameFromProfile =
            profile.name || profile.nickname || (user?.name as string);
          if (nameFromProfile) {
            setDisplayName(nameFromProfile);
            return;
          }
        } catch (e) {
          // ignore
        }
      })();
    });

    return () => unsubscribe();
  }, [user]);

  return displayName;
}
