-- Migration: Create images table
-- Purpose: Store metadata for S3 images used in card backgrounds
-- Date: 2025-09-05

CREATE TABLE IF NOT EXISTS images (
    id SERIAL PRIMARY KEY,
    s3_key VARCHAR(512) NOT NULL UNIQUE,
    filename VARCHAR(255),
    width INTEGER,
    height INTEGER,
    file_size_bytes BIGINT,
    content_type VARCHAR(100),
    metadata JSONB,
    active BOOLEAN NOT NULL DEFAULT true,
    last_used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_images_s3_key ON images(s3_key);
CREATE INDEX IF NOT EXISTS idx_images_active ON images(active);
CREATE INDEX IF NOT EXISTS idx_images_last_used_at ON images(last_used_at);

-- Add comment to table
COMMENT ON TABLE images IS 'Stores metadata for S3 images used in application card backgrounds';
COMMENT ON COLUMN images.s3_key IS 'S3 object key for the image file';
COMMENT ON COLUMN images.filename IS 'Original filename of the image';
COMMENT ON COLUMN images.width IS 'Image width in pixels';
COMMENT ON COLUMN images.height IS 'Image height in pixels';
COMMENT ON COLUMN images.file_size_bytes IS 'File size in bytes';
COMMENT ON COLUMN images.content_type IS 'MIME type of the image file';
COMMENT ON COLUMN images.metadata IS 'Additional metadata about the image';
COMMENT ON COLUMN images.active IS 'Whether this image is available for use';
COMMENT ON COLUMN images.last_used_at IS 'Timestamp when this image was last selected for use';
