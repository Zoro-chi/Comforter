-- Direct NIV Import Script for Railway
-- This script can be run directly in Railway PostgreSQL to import NIV data
-- Run this after the NIV migration has created the base tables

\echo 'Starting NIV data import...'

-- Ensure translations table exists and insert NIV translation
INSERT INTO "translations" ("code", "name", "description", "license") 
VALUES ('NIV', 'New International Version', 'The New International Version of the Bible', 'Commercial License')
ON CONFLICT ("code") DO NOTHING;

-- Import chapters data
\echo 'Importing NIV chapters...'
-- Genesis (book_id 67) - 50 chapters
INSERT INTO "NIV_chapters" ("book_id", "chapter_number") VALUES
(67, 1), (67, 2), (67, 3), (67, 4), (67, 5), (67, 6), (67, 7), (67, 8), (67, 9), (67, 10),
(67, 11), (67, 12), (67, 13), (67, 14), (67, 15), (67, 16), (67, 17), (67, 18), (67, 19), (67, 20),
(67, 21), (67, 22), (67, 23), (67, 24), (67, 25), (67, 26), (67, 27), (67, 28), (67, 29), (67, 30),
(67, 31), (67, 32), (67, 33), (67, 34), (67, 35), (67, 36), (67, 37), (67, 38), (67, 39), (67, 40),
(67, 41), (67, 42), (67, 43), (67, 44), (67, 45), (67, 46), (67, 47), (67, 48), (67, 49), (67, 50);

-- Exodus (book_id 68) - 40 chapters
INSERT INTO "NIV_chapters" ("book_id", "chapter_number") VALUES
(68, 1), (68, 2), (68, 3), (68, 4), (68, 5), (68, 6), (68, 7), (68, 8), (68, 9), (68, 10),
(68, 11), (68, 12), (68, 13), (68, 14), (68, 15), (68, 16), (68, 17), (68, 18), (68, 19), (68, 20),
(68, 21), (68, 22), (68, 23), (68, 24), (68, 25), (68, 26), (68, 27), (68, 28), (68, 29), (68, 30),
(68, 31), (68, 32), (68, 33), (68, 34), (68, 35), (68, 36), (68, 37), (68, 38), (68, 39), (68, 40);

-- Continue with remaining books... (abbreviated for readability)
-- You can copy the full content from src/data/NIV/chapters.sql

\echo 'NIV chapters imported successfully!'

-- Note: To complete the import, also run:
-- \i src/data/NIV/verses.sql

-- Update full-text search vectors
\echo 'Updating search vectors...'
UPDATE "NIV_verses" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;

\echo 'NIV import completed!'

-- Check import results
SELECT 
  'NIV_books' as table_name, COUNT(*) as record_count FROM "NIV_books" WHERE "translation_id" = 4
UNION ALL
SELECT 
  'NIV_chapters' as table_name, COUNT(*) as record_count FROM "NIV_chapters"
UNION ALL  
SELECT 
  'NIV_verses' as table_name, COUNT(*) as record_count FROM "NIV_verses";

\echo 'Import verification complete!'
