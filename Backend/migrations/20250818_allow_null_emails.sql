-- Migration to allow NULL emails for anonymous users
-- This fixes the unique constraint issue with empty email strings

-- First, update any existing empty string emails to NULL
UPDATE users SET email = NULL WHERE email = '';

-- Then modify the column to allow NULL values
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Note: The unique constraint remains, but NULL values are allowed
-- and multiple NULL values don't violate uniqueness in PostgreSQL
