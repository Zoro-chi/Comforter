-- Public Devotionals Table Migration
-- Run this SQL directly against your PostgreSQL database

-- Drop table if exists (be careful with this in production)
DROP TABLE IF EXISTS public_devotionals;

-- Create public_devotionals table with correct column names
CREATE TABLE public_devotionals (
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

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Ensure trigger is recreated safely
DROP TRIGGER IF EXISTS update_public_devotionals_updated_at ON public_devotionals;
CREATE TRIGGER update_public_devotionals_updated_at
    BEFORE UPDATE ON public_devotionals
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert a sample devotional for testing
INSERT INTO public_devotionals (
    date, 
    title, 
    devotional_text, 
    anchor_verse, 
    daily_theme,
    special_day,
    theme,
    estimated_reading_time
) VALUES (
    CURRENT_DATE,
    'Finding Peace in God''s Presence',
    'In our fast-paced world, it can be challenging to find moments of true peace. Yet, Scripture reminds us that God is our refuge and strength, an ever-present help in times of trouble. When we feel overwhelmed by life''s demands, we can turn to Him and find the rest our souls desperately need. His peace surpasses all understanding and guards our hearts and minds. Today, take a moment to be still and know that He is God. In His presence, anxiety melts away, and we discover the tranquility that comes from trusting in His perfect plan for our lives.',
    '"Be still, and know that I am God; I will be exalted among the nations, I will be exalted in the earth." - Psalm 46:10',
    'Finding Peace in God''s Presence',
    NULL,
    'Peace',
    5
);

-- Verify the table was created successfully
SELECT COUNT(*) as total_devotionals FROM public_devotionals;
