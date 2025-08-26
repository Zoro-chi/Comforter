-- Simplified version of personalized_devotionals table creation
-- Use this if the full migration fails

-- Step 1: Create the table
CREATE TABLE IF NOT EXISTS personalized_devotionals (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  date DATE NOT NULL,
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  anchor_verse VARCHAR(500) NOT NULL,
  daily_theme VARCHAR(500) NOT NULL,
  action_step TEXT NOT NULL,
  reflection_question TEXT NOT NULL,
  user_preferences JSONB,
  generation_timestamp TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Step 2: Create indexes (run only after step 1 succeeds)
CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_user_id ON personalized_devotionals(user_id);
CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_date ON personalized_devotionals(date);
CREATE UNIQUE INDEX IF NOT EXISTS unique_user_date_devotional ON personalized_devotionals(user_id, date);
