-- Migration: Create videos table for S3 video management
-- Created: 2025-09-04

CREATE TABLE IF NOT EXISTS videos (
  id BIGSERIAL PRIMARY KEY,
  s3_key TEXT NOT NULL UNIQUE,
  filename TEXT,
  content_type TEXT DEFAULT 'video/mp4',
  width INT,
  height INT,
  duration_seconds INT,
  file_size_bytes BIGINT,
  active BOOLEAN DEFAULT TRUE NOT NULL,
  last_used_at TIMESTAMPTZ,
  usage_count INT DEFAULT 0 NOT NULL,
  tags TEXT[], -- Array of tags for categorization
  metadata JSONB, -- Additional metadata like resolution, fps, etc.
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_videos_last_used_at ON videos(last_used_at);
CREATE INDEX IF NOT EXISTS idx_videos_active_last_used ON videos(active, last_used_at);
CREATE INDEX IF NOT EXISTS idx_videos_active_usage_count ON videos(active, usage_count);
CREATE INDEX IF NOT EXISTS idx_videos_s3_key ON videos(s3_key);

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Ensure trigger is recreated safely
DROP TRIGGER IF EXISTS update_videos_updated_at ON videos;
CREATE TRIGGER update_videos_updated_at
  BEFORE UPDATE ON videos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add video_s3_key column to public_devotionals table
ALTER TABLE public_devotionals 
ADD COLUMN IF NOT EXISTS video_s3_key TEXT REFERENCES videos(s3_key);

-- Index for the foreign key
CREATE INDEX IF NOT EXISTS idx_public_devotionals_video_s3_key 
ON public_devotionals(video_s3_key);

-- Comments
COMMENT ON TABLE videos IS 'Stores metadata for videos in S3 bucket for devotional backgrounds';
COMMENT ON COLUMN videos.s3_key IS 'S3 object key/path for the video file';
COMMENT ON COLUMN videos.last_used_at IS 'When this video was last assigned to a devotional';
COMMENT ON COLUMN videos.usage_count IS 'Number of times this video has been used';
COMMENT ON COLUMN videos.active IS 'Whether this video is available for selection';
COMMENT ON COLUMN public_devotionals.video_s3_key IS 'S3 key of the video associated with this devotional';
