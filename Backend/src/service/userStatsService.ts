import { QueryTypes } from "sequelize";
import { sequelize } from "../db/pg/connection";
import UserStats from "../db/pg/models/userStats";
import UserActivity from "../db/pg/models/userActivity";

export interface UserStatsData {
  streak_count: number;
  longest_streak: number;
  total_devotionals_completed: number;
  total_prayers: number;
  days_active_30d: number;
}

export interface ActivityRecordData {
  userId: number;
  activityDate: string; // YYYY-MM-DD format
  activityType: "devotional" | "prayer" | "reflection";
  metadata?: object;
}

// Calculate if two dates are consecutive days
function isConsecutiveDay(current: Date, previous: Date | string): boolean {
  const currentDate = current instanceof Date ? current : new Date(current);
  const previousDate = previous instanceof Date ? previous : new Date(previous);

  // Set both dates to midnight for accurate day comparison
  const currentMidnight = new Date(currentDate);
  currentMidnight.setHours(0, 0, 0, 0);

  const previousMidnight = new Date(previousDate);
  previousMidnight.setHours(0, 0, 0, 0);

  const oneDayMs = 24 * 60 * 60 * 1000;
  return currentMidnight.getTime() - previousMidnight.getTime() === oneDayMs;
}

// Calculate if two dates are the same day
function isSameDay(date1: Date, date2: Date | string): boolean {
  const d1 = date1 instanceof Date ? date1 : new Date(date1);
  const d2 = date2 instanceof Date ? date2 : new Date(date2);

  return d1.toDateString() === d2.toDateString();
}

export const recordUserActivity = async (
  data: ActivityRecordData
): Promise<{ newActivity: boolean; stats: UserStatsData }> => {
  const transaction = await sequelize.transaction();

  try {
    const { userId, activityDate, activityType, metadata = {} } = data;
    const activityDateObj = new Date(activityDate + "T00:00:00Z");

    // 1. Check if this is the first activity for this date BEFORE inserting
    const existingActivitiesForDate = await UserActivity.count({
      where: {
        user_id: userId,
        activity_date: activityDateObj,
      },
      transaction,
    });

    const isFirstActivityForDay = existingActivitiesForDate === 0;

    // 2. Try to insert activity record (idempotent)
    const [activity, created] = await UserActivity.findOrCreate({
      where: {
        user_id: userId,
        activity_date: activityDateObj,
        activity_type: activityType,
      },
      defaults: {
        user_id: userId,
        activity_date: activityDateObj,
        activity_type: activityType,
        metadata,
      },
      transaction,
    });

    // 3. If this is a new activity record, update user stats
    if (created) {
      // Get or create user stats
      let [userStats] = await UserStats.findOrCreate({
        where: { user_id: userId },
        defaults: {
          user_id: userId,
          streak_count: 0,
          longest_streak: 0,
          total_devotionals_completed: 0,
          total_prayers: 0,
        },
        transaction,
      });

      // Update counters based on activity type
      const updates: any = { updated_at: new Date() };

      // Only increment the specific counter for this activity type
      if (activityType === "devotional") {
        updates.total_devotionals_completed =
          userStats.total_devotionals_completed + 1;
      } else if (activityType === "prayer") {
        updates.total_prayers = userStats.total_prayers + 1;
      }

      // Update streak logic only if this is the first activity for the day
      if (isFirstActivityForDay) {
        if (!userStats.last_active_date) {
          // First time user activity
          updates.streak_count = 1;
          updates.streak_start_date = activityDateObj;
          updates.longest_streak = 1;
        } else if (isSameDay(activityDateObj, userStats.last_active_date)) {
          // Same day - no streak change (shouldn't happen due to our logic, but safety check)
        } else if (
          isConsecutiveDay(activityDateObj, userStats.last_active_date)
        ) {
          // Consecutive day - extend streak
          updates.streak_count = userStats.streak_count + 1;
          updates.longest_streak = Math.max(
            userStats.longest_streak,
            updates.streak_count
          );
        } else {
          // Gap in activity - check if streak should be reset to 0 first
          const lastActiveDate = new Date(userStats.last_active_date);
          lastActiveDate.setHours(0, 0, 0, 0);

          const currentDate = new Date(activityDateObj);
          currentDate.setHours(0, 0, 0, 0);

          const daysDiff = Math.floor(
            (currentDate.getTime() - lastActiveDate.getTime()) /
              (24 * 60 * 60 * 1000)
          );

          if (daysDiff > 1) {
            // More than 1 day gap - streak was broken, reset to 0 then start at 1
            updates.streak_count = 1;
          } else {
            // Exactly 1 day gap (missed yesterday, back today) - start fresh at 1
            updates.streak_count = 1;
          }
          updates.streak_start_date = activityDateObj;
        }

        updates.last_active_date = activityDateObj;
      }

      await userStats.update(updates, { transaction });
    }

    // 3. Get updated stats with days_active_30d calculation
    const stats = await getUserStats(userId, transaction);

    await transaction.commit();

    return {
      newActivity: created,
      stats,
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

export const getUserStats = async (
  userId: number,
  transaction?: any
): Promise<UserStatsData> => {
  // Get basic stats
  const userStats = await UserStats.findOne({
    where: { user_id: userId },
    transaction,
  });

  if (!userStats) {
    return {
      streak_count: 0,
      longest_streak: 0,
      total_devotionals_completed: 0,
      total_prayers: 0,
      days_active_30d: 0,
    };
  }

  // Calculate days active in last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  const [result] = (await sequelize.query(
    `
    SELECT COUNT(DISTINCT activity_date) as days_active_30d
    FROM user_activity 
    WHERE user_id = :userId 
    AND activity_date >= :thirtyDaysAgo
    `,
    {
      replacements: {
        userId,
        thirtyDaysAgo: thirtyDaysAgo.toISOString().split("T")[0],
      },
      type: QueryTypes.SELECT,
      transaction,
    }
  )) as [{ days_active_30d: string }];

  return {
    streak_count: calculateCurrentStreak(userStats),
    longest_streak: userStats.longest_streak,
    total_devotionals_completed: userStats.total_devotionals_completed,
    total_prayers: userStats.total_prayers,
    days_active_30d: parseInt(result.days_active_30d) || 0,
  };
};

// Helper function to calculate current streak based on activity gaps
function calculateCurrentStreak(userStats: any): number {
  if (!userStats.last_active_date || userStats.streak_count === 0) {
    return 0;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastActiveDate = new Date(userStats.last_active_date);
  lastActiveDate.setHours(0, 0, 0, 0);

  const daysSinceActive = Math.floor(
    (today.getTime() - lastActiveDate.getTime()) / (24 * 60 * 60 * 1000)
  );

  // If more than 1 day since last activity, current streak should be 0
  if (daysSinceActive > 1) {
    return 0;
  }

  // If active today or yesterday, return stored streak
  return userStats.streak_count;
}

export const initializeUserStats = async (
  userId: number
): Promise<UserStatsData> => {
  await UserStats.findOrCreate({
    where: { user_id: userId },
    defaults: {
      user_id: userId,
      streak_count: 0,
      longest_streak: 0,
      total_devotionals_completed: 0,
      total_prayers: 0,
    },
  });

  return getUserStats(userId);
};
