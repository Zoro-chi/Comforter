-- Migration to create public_devotionals table
-- This table stores the daily public devotionals that are visible to all users

CREATE TABLE IF NOT EXISTS public_devotionals (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    devotional_text TEXT NOT NULL,
    anchor_verse TEXT NOT NULL,
    daily_theme VARCHAR(255),
    opening_prayer TEXT,
    closing_prayer TEXT,
    reflection_questions JSONB DEFAULT '[]'::jsonb,
    action_step TEXT,
    scripture_references JSONB DEFAULT '[]'::jsonb,
    prayer_points JSONB DEFAULT '[]'::jsonb,
    next_suggested_reading JSONB DEFAULT '[]'::jsonb,
    special_day VARCHAR(255),
    theme VARCHAR(255),
    estimated_reading_time INTEGER DEFAULT 5,
    
    -- Video metadata fields
    video_id VARCHAR(255),
    video_title VARCHAR(255),
    video_url TEXT,
    video_thumbnail TEXT,
    video_channel_title VARCHAR(255),
    video_channel_thumbnail TEXT,
    video_description TEXT,
    video_meta JSONB,
    
    generation_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_public_devotionals_date ON public_devotionals(date);
CREATE INDEX IF NOT EXISTS idx_public_devotionals_special_day ON public_devotionals(special_day);
CREATE INDEX IF NOT EXISTS idx_public_devotionals_theme ON public_devotionals(theme);
CREATE INDEX IF NOT EXISTS idx_public_devotionals_created_at ON public_devotionals(created_at);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_public_devotionals_updated_at ON public_devotionals;
CREATE TRIGGER update_public_devotionals_updated_at
    BEFORE UPDATE ON public_devotionals
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
