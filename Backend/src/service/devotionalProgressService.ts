import { QueryTypes } from "sequelize";
import { sequelize } from "../db/pg/connection";

export interface DevotionalProgressData {
  user_id: number;
  devotional_id: number; // Integer ID to match devotional tables
  completed: boolean;
  completed_at?: Date;
  reading_seconds?: number;
}

export interface MarkDevotionalCompleteData {
  userId: number;
  devotionalId: number; // Integer ID to match devotional tables
  readingSeconds?: number;
}

/**
 * Mark a specific devotional as complete for a user
 * Returns whether this was a new completion (for stats tracking)
 */
export const markDevotionalComplete = async (
  data: MarkDevotionalCompleteData
): Promise<{ newCompletion: boolean; progress: DevotionalProgressData }> => {
  const transaction = await sequelize.transaction();

  try {
    const { userId, devotionalId, readingSeconds = 0 } = data;

    // Try to insert or update devotional progress
    const result = await sequelize.query(
      `INSERT INTO devotional_progress (user_id, devotional_id, completed, completed_at, reading_seconds, created_at)
       VALUES (:userId, :devotionalId, true, now(), :readingSeconds, now())
       ON CONFLICT (user_id, devotional_id) 
       DO UPDATE SET 
         completed = true,
         completed_at = CASE WHEN devotional_progress.completed = false THEN now() ELSE devotional_progress.completed_at END,
         reading_seconds = GREATEST(devotional_progress.reading_seconds, EXCLUDED.reading_seconds)
       RETURNING *, (xmax = 0) AS was_inserted`,
      {
        replacements: { userId, devotionalId, readingSeconds },
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    const progressRow = (result as any)[0];
    const newCompletion = progressRow.was_inserted || !progressRow.completed;

    await transaction.commit();

    return {
      newCompletion,
      progress: {
        user_id: progressRow.user_id,
        devotional_id: progressRow.devotional_id,
        completed: progressRow.completed,
        completed_at: progressRow.completed_at,
        reading_seconds: progressRow.reading_seconds,
      },
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

/**
 * Check if a user has completed a specific devotional
 */
export const getDevotionalProgress = async (
  userId: number,
  devotionalId: number // Integer ID to match devotional tables
): Promise<DevotionalProgressData | null> => {
  const result = await sequelize.query(
    `SELECT user_id, devotional_id, completed, completed_at, reading_seconds
     FROM devotional_progress
     WHERE user_id = :userId AND devotional_id = :devotionalId`,
    {
      replacements: { userId, devotionalId },
      type: QueryTypes.SELECT,
    }
  );

  if (result.length === 0) {
    return null;
  }

  const row = (result as any)[0];
  return {
    user_id: row.user_id,
    devotional_id: row.devotional_id,
    completed: row.completed,
    completed_at: row.completed_at,
    reading_seconds: row.reading_seconds,
  };
};

/**
 * Get user's devotional completion stats
 */
export const getUserDevotionalStats = async (userId: number) => {
  const result = await sequelize.query(
    `SELECT 
       COUNT(*) AS total_completed,
       COUNT(CASE WHEN completed_at >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) AS completed_last_30_days,
       COUNT(CASE WHEN completed_at >= CURRENT_DATE - INTERVAL '7 days' THEN 1 END) AS completed_last_7_days
     FROM devotional_progress
     WHERE user_id = :userId AND completed = true`,
    {
      replacements: { userId },
      type: QueryTypes.SELECT,
    }
  );

  return (result as any)[0];
};
