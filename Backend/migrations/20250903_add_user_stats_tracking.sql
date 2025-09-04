-- Migration: Add user stats tracking tables
-- Created: 2025-09-03
-- Description: Add tables for tracking user streaks, devotionals, and activity

BEGIN;

-- Table for aggregated user statistics
CREATE TABLE IF NOT EXISTS user_stats (
  user_id bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  streak_count integer DEFAULT 0 NOT NULL,
  streak_start_date date,
  last_active_date date,
  longest_streak integer DEFAULT 0 NOT NULL,
  total_devotionals_completed integer DEFAULT 0 NOT NULL,
  total_prayers integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Table for daily activity tracking (idempotent markers)
CREATE TABLE IF NOT EXISTS user_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_date date NOT NULL, -- date in user's local timezone
  activity_type text NOT NULL, -- 'devotional' | 'prayer' | 'reflection'
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, activity_date, activity_type)
);

-- Table for devotional progress tracking
CREATE TABLE IF NOT EXISTS devotional_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  devotional_id uuid NOT NULL,
  completed boolean DEFAULT false,
  completed_at timestamptz,
  reading_seconds integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, devotional_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_activity_user_date ON user_activity(user_id, activity_date);
CREATE INDEX IF NOT EXISTS idx_user_activity_type ON user_activity(activity_type);
CREATE INDEX IF NOT EXISTS idx_devotional_progress_user ON devotional_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_stats_user ON user_stats(user_id);

-- Initialize user_stats for existing users
INSERT INTO user_stats (user_id, streak_count, total_devotionals_completed, total_prayers, created_at, updated_at)
SELECT id, 0, 0, 0, now(), now()
FROM users
ON CONFLICT (user_id) DO NOTHING;

COMMIT;
