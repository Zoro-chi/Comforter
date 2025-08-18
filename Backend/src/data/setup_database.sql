-- SQL script to update the existing Bible verse tables with tsvector support
-- Run this SQL in your PostgreSQL database to set up the tables for Scripture Search Agent

-- Add tsvector columns for full-text search if they don't exist
ALTER TABLE "KJV_verses" ADD COLUMN IF NOT EXISTS tsvector TSVECTOR;
ALTER TABLE "ASV_verses" ADD COLUMN IF NOT EXISTS tsvector TSVECTOR;
ALTER TABLE "BSB_verses" ADD COLUMN IF NOT EXISTS tsvector TSVECTOR;
ALTER TABLE "NIV_verses" ADD COLUMN IF NOT EXISTS tsvector TSVECTOR;

-- Create GIN indexes for efficient tsvector searching if they don't exist
CREATE INDEX IF NOT EXISTS idx_kjv_verses_tsvector ON "KJV_verses" USING GIN(tsvector);
CREATE INDEX IF NOT EXISTS idx_asv_verses_tsvector ON "ASV_verses" USING GIN(tsvector);
CREATE INDEX IF NOT EXISTS idx_bsb_verses_tsvector ON "BSB_verses" USING GIN(tsvector);
CREATE INDEX IF NOT EXISTS idx_niv_verses_tsvector ON "NIV_verses" USING GIN(tsvector);

-- Initialize or update the tsvector columns based on verse text
UPDATE "KJV_verses" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;
UPDATE "ASV_verses" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;
UPDATE "BSB_verses" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;
UPDATE "NIV_verses" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;

-- Function to update tsvector column (works with the actual schema)
CREATE OR REPLACE FUNCTION update_verse_tsvector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.tsvector := to_tsvector('english', COALESCE(NEW.text, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for each Bible version table
DROP TRIGGER IF EXISTS trig_update_kjv_verse_tsvector ON "KJV_verses";
CREATE TRIGGER trig_update_kjv_verse_tsvector
BEFORE INSERT OR UPDATE ON "KJV_verses"
FOR EACH ROW EXECUTE FUNCTION update_verse_tsvector();

DROP TRIGGER IF EXISTS trig_update_asv_verse_tsvector ON "ASV_verses";
CREATE TRIGGER trig_update_asv_verse_tsvector
BEFORE INSERT OR UPDATE ON "ASV_verses"
FOR EACH ROW EXECUTE FUNCTION update_verse_tsvector();

DROP TRIGGER IF EXISTS trig_update_bsb_verse_tsvector ON "BSB_verses";
CREATE TRIGGER trig_update_bsb_verse_tsvector
BEFORE INSERT OR UPDATE ON "BSB_verses"
FOR EACH ROW EXECUTE FUNCTION update_verse_tsvector();

DROP TRIGGER IF EXISTS trig_update_niv_verse_tsvector ON "NIV_verses";
CREATE TRIGGER trig_update_niv_verse_tsvector
BEFORE INSERT OR UPDATE ON "NIV_verses"
FOR EACH ROW EXECUTE FUNCTION update_verse_tsvector();

-- Create a view to simplify search across all Bible versions
CREATE OR REPLACE VIEW all_bible_verses AS
SELECT 
    'KJV_' || book_id || '.' || chapter || '.' || verse AS id,
    b.name AS book_name,
    chapter,
    verse,
    text,
    b.name || ' ' || chapter || ':' || verse AS reference,
    'KJV' AS translation,
    tsvector
FROM "KJV_verses" v
JOIN "KJV_books" b ON v.book_id = b.book_number

UNION ALL

SELECT 
    'BSB_' || book_id || '.' || chapter || '.' || verse AS id,
    b.name AS book_name,
    chapter,
    verse,
    text,
    b.name || ' ' || chapter || ':' || verse AS reference,
    'BSB' AS translation,
    tsvector
FROM "BSB_verses" v
JOIN "BSB_books" b ON v.book_id = b.book_number

UNION ALL

SELECT 
    'ASV_' || book_id || '.' || chapter || '.' || verse AS id,
    b.name AS book_name,
    chapter,
    verse,
    text,
    b.name || ' ' || chapter || ':' || verse AS reference,
    'ASV' AS translation,
    tsvector
FROM "ASV_verses" v
JOIN "ASV_books" b ON v.book_id = b.book_number

UNION ALL

SELECT 
    'NIV_' || book_id || '.' || chapter || '.' || verse AS id,
    b.name AS book_name,
    chapter,
    verse,
    text,
    b.name || ' ' || chapter || ':' || verse AS reference,
    'NIV' AS translation,
    tsvector
FROM "NIV_verses" v
JOIN "NIV_books" b ON v.book_id = b.book_number;

-- Note: If the books table has a different structure, adjust the view definition accordingly
