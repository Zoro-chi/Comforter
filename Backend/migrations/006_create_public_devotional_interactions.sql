-- Create likes and comments tables for public_devotionals
-- Run this SQL directly against your PostgreSQL database

BEGIN;

-- Create likes table
CREATE TABLE IF NOT EXISTS public_devotional_likes (
    id SERIAL PRIMARY KEY,
    devotional_id INTEGER NOT NULL REFERENCES public_devotionals(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (devotional_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_public_devotional_likes_devotional ON public_devotional_likes(devotional_id);
CREATE INDEX IF NOT EXISTS idx_public_devotional_likes_user ON public_devotional_likes(user_id);

-- Create comments table
CREATE TABLE IF NOT EXISTS public_devotional_comments (
    id SERIAL PRIMARY KEY,
    devotional_id INTEGER NOT NULL REFERENCES public_devotionals(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_public_devotional_comments_devotional ON public_devotional_comments(devotional_id);
CREATE INDEX IF NOT EXISTS idx_public_devotional_comments_created_at ON public_devotional_comments(created_at);

COMMIT;
