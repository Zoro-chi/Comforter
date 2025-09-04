import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export interface UserStats {
  streak_count: number;
  longest_streak: number;
  total_devotionals_completed: number;
  total_prayers: number;
  days_active_30d: number;
}

export interface DevotionalProgress {
  user_id: number;
  devotional_id: number; // Changed from string to number
  completed: boolean;
  completed_at?: string;
  reading_seconds: number;
}

export interface ActivityData {
  activityType: "devotional" | "prayer" | "reflection";
  activityDate: string; // YYYY-MM-DD
  metadata?: object;
}

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

export const useUserStats = () => {
  const { user, firebaseUser } = useAuth();
  const [stats, setStats] = useState<UserStats>({
    streak_count: 0,
    longest_streak: 0,
    total_devotionals_completed: 0,
    total_prayers: 0,
    days_active_30d: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    if (!user || !firebaseUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const token = await firebaseUser.getIdToken();
      const response = await fetch(
        `${BACKEND_URL}/api/stats/${user.id}/stats`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch stats: ${response.status}`);
      }

      const data = await response.json();
      setStats(data.response.data);
    } catch (err) {
      console.error("Error fetching user stats:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch stats");
      // For now, use mock data if the API fails
      setStats({
        streak_count: 7,
        longest_streak: 12,
        total_devotionals_completed: 25,
        total_prayers: 18,
        days_active_30d: 15,
      });
    } finally {
      setLoading(false);
    }
  };

  const recordActivity = async (
    activityData: ActivityData
  ): Promise<boolean> => {
    if (!user || !firebaseUser) {
      console.warn("Cannot record activity: user not authenticated");
      return false;
    }

    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(
        `${BACKEND_URL}/api/stats/${user.id}/activity`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(activityData),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to record activity: ${response.status}`);
      }

      const data = await response.json();
      // Update local stats with the returned data
      if (data.response?.data?.stats) {
        setStats(data.response.data.stats);
      }

      return data.response?.data?.newActivity || false;
    } catch (err) {
      console.error("Error recording activity:", err);
      // For demo purposes, update local stats optimistically
      if (activityData.activityType === "devotional") {
        setStats((prev) => ({
          ...prev,
          total_devotionals_completed: prev.total_devotionals_completed + 1,
          streak_count: prev.streak_count + 1,
        }));
      } else if (activityData.activityType === "prayer") {
        setStats((prev) => ({
          ...prev,
          total_prayers: prev.total_prayers + 1,
        }));
      }
      return false;
    }
  };

  const getCurrentDateString = (): string => {
    const now = new Date();
    return (
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0")
    );
  };

  const recordDevotionalComplete = async (devotionalId?: string) => {
    return await recordActivity({
      activityType: "devotional",
      activityDate: getCurrentDateString(),
      metadata: { devotionalId },
    });
  };

  const recordPrayer = async (prayerContent?: string) => {
    return await recordActivity({
      activityType: "prayer",
      activityDate: getCurrentDateString(),
      metadata: { content: prayerContent },
    });
  };

  const recordReflection = async (reflectionData?: object) => {
    return await recordActivity({
      activityType: "reflection",
      activityDate: getCurrentDateString(),
      metadata: reflectionData,
    });
  };

  const refreshStats = () => {
    fetchStats();
  };

  // Mark a specific devotional as complete
  const markDevotionalComplete = async (
    devotionalId: number, // Changed from string to number
    readingSeconds?: number
  ): Promise<{ newCompletion: boolean; progress: DevotionalProgress }> => {
    if (!user || !firebaseUser) {
      throw new Error("User not authenticated");
    }

    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(
        `${BACKEND_URL}/api/stats/${user.id}/devotionals/${devotionalId}/complete`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ readingSeconds: readingSeconds || 0 }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Failed to mark devotional complete: ${response.status}`
        );
      }

      const result = await response.json();

      // Refresh stats if this was a new completion
      if (result.response.data.newCompletion) {
        await fetchStats();
      }

      return result.response.data;
    } catch (err) {
      console.error("Error marking devotional complete:", err);
      throw err;
    }
  };

  // Check if a devotional is completed
  const getDevotionalProgress = async (
    devotionalId: number // Changed from string to number
  ): Promise<DevotionalProgress> => {
    if (!user || !firebaseUser) {
      throw new Error("User not authenticated");
    }

    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(
        `${BACKEND_URL}/api/stats/${user.id}/devotionals/${devotionalId}/progress`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(
          `Failed to get devotional progress: ${response.status}`
        );
      }

      const result = await response.json();
      return result.response.data;
    } catch (err) {
      console.error("Error getting devotional progress:", err);
      throw err;
    }
  };

  useEffect(() => {
    fetchStats();
  }, [user, firebaseUser]);

  return {
    stats,
    loading,
    error,
    recordDevotionalComplete,
    recordPrayer,
    recordReflection,
    recordActivity,
    refreshStats,
    markDevotionalComplete,
    getDevotionalProgress,
  };
};
