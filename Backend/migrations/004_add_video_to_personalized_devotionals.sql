-- Migration: Add video fields to personalized_devotionals table
-- Date: 2025-08-27
-- Description: Add video metadata fields to support YouTube video integration

-- Add video-related columns to store YouTube video metadata
ALTER TABLE personalized_devotionals 
ADD COLUMN IF NOT EXISTS video_id VARCHAR(255),
ADD COLUMN IF NOT EXISTS video_title VARCHAR(1000),
ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000),
ADD COLUMN IF NOT EXISTS video_thumbnail VARCHAR(1000),
ADD COLUMN IF NOT EXISTS video_channel_title VARCHAR(500),
ADD COLUMN IF NOT EXISTS video_description TEXT,
ADD COLUMN IF NOT EXISTS video_meta JSONB;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_video_id ON personalized_devotionals(video_id);
CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_user_date ON personalized_devotionals(user_id, date);

-- Add comments for documentation
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_description 
        WHERE objoid = 'personalized_devotionals'::regclass 
        AND objsubid = (
            SELECT attnum FROM pg_attribute 
            WHERE attrelid = 'personalized_devotionals'::regclass 
            AND attname = 'video_id'
        )
    ) THEN
        COMMENT ON COLUMN personalized_devotionals.video_id IS 'YouTube video ID for the devotional';
        COMMENT ON COLUMN personalized_devotionals.video_title IS 'Title of the YouTube video';
        COMMENT ON COLUMN personalized_devotionals.video_url IS 'Full YouTube URL for the video';
        COMMENT ON COLUMN personalized_devotionals.video_thumbnail IS 'Thumbnail image URL for the video';
        COMMENT ON COLUMN personalized_devotionals.video_channel_title IS 'YouTube channel name';
        COMMENT ON COLUMN personalized_devotionals.video_description IS 'Brief description of the video';
        COMMENT ON COLUMN personalized_devotionals.video_meta IS 'Additional video metadata as JSON';
    END IF;
END $$;
