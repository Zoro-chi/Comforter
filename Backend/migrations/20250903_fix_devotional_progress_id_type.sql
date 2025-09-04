-- Fix devotional_progress table devotional_id column type
-- Change from uuid to bigint to match the actual devotional.id type

-- Drop the existing table and recreate with correct types
DROP TABLE IF EXISTS devotional_progress;

-- Recreate with correct devotional_id type
CREATE TABLE IF NOT EXISTS devotional_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  devotional_id bigint NOT NULL, -- Changed from uuid to bigint
  completed boolean DEFAULT false,
  completed_at timestamptz,
  reading_seconds integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, devotional_id)
);

-- Recreate the index
CREATE INDEX IF NOT EXISTS idx_devotional_progress_user ON devotional_progress(user_id);
