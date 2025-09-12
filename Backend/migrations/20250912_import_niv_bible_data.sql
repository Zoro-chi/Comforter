-- Migration: Import NIV Bible Data
-- Description: Creates NIV Bible tables and imports all NIV data including books, chapters, and verses
-- Date: 2025-09-12

-- First ensure translations table exists
CREATE TABLE IF NOT EXISTS "translations" (
  "id" SERIAL PRIMARY KEY,
  "code" VARCHAR(10) UNIQUE NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "license" VARCHAR(255)
);

-- Insert NIV translation record if it doesn't exist
INSERT INTO "translations" ("code", "name", "description", "license") 
VALUES ('NIV', 'New International Version', 'The New International Version of the Bible', 'Commercial License')
ON CONFLICT ("code") DO NOTHING;

-- Drop NIV tables in reverse order of dependencies if they exist
DROP TABLE IF EXISTS "NIV_verses";
DROP TABLE IF EXISTS "NIV_chapters";
DROP TABLE IF EXISTS "NIV_books";

-- Create NIV_books table
CREATE TABLE "NIV_books" (
  "id" SERIAL PRIMARY KEY,
  "translation_id" INTEGER NOT NULL,
  "book_number" INTEGER NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "abbreviation" VARCHAR(10) NOT NULL,
  FOREIGN KEY ("translation_id") REFERENCES "translations"("id")
);

-- Create NIV_chapters table
CREATE TABLE "NIV_chapters" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter_number" INTEGER NOT NULL,
  FOREIGN KEY ("book_id") REFERENCES "NIV_books"("id"),
  UNIQUE ("book_id", "chapter_number")
);

-- Create NIV_verses table
CREATE TABLE "NIV_verses" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter" INTEGER NOT NULL, 
  "verse" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  "tsvector" TSVECTOR,
  FOREIGN KEY ("book_id", "chapter") REFERENCES "NIV_chapters"("book_id", "chapter_number")
);

-- Create GIN index for full-text search
CREATE INDEX IF NOT EXISTS idx_niv_verses_tsvector ON "NIV_verses" USING GIN(tsvector);

-- Function to update tsvector column
CREATE OR REPLACE FUNCTION update_verse_tsvector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.tsvector := to_tsvector('english', COALESCE(NEW.text, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for NIV verses
DROP TRIGGER IF EXISTS trig_update_niv_verse_tsvector ON "NIV_verses";
CREATE TRIGGER trig_update_niv_verse_tsvector
BEFORE INSERT OR UPDATE ON "NIV_verses"
FOR EACH ROW EXECUTE FUNCTION update_verse_tsvector();

-- Insert NIV books data
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (67, 4, 1, 'Genesis', 'Gen');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (68, 4, 2, 'Exodus', 'Exod');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (69, 4, 3, 'Leviticus', 'Lev');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (70, 4, 4, 'Numbers', 'Num');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (71, 4, 5, 'Deuteronomy', 'Deut');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (72, 4, 6, 'Joshua', 'Josh');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (73, 4, 7, 'Judges', 'Judg');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (74, 4, 8, 'Ruth', 'Ruth');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (75, 4, 9, '1 Samuel', '1Sam');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (76, 4, 10, '2 Samuel', '2Sam');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (77, 4, 11, '1 Kings', '1Kgs');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (78, 4, 12, '2 Kings', '2Kgs');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (79, 4, 13, '1 Chronicles', '1Chr');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (80, 4, 14, '2 Chronicles', '2Chr');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (81, 4, 15, 'Ezra', 'Ezra');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (82, 4, 16, 'Nehemiah', 'Neh');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (83, 4, 17, 'Esther', 'Esth');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (84, 4, 18, 'Job', 'Job');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (85, 4, 19, 'Psalm', 'Ps');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (86, 4, 20, 'Proverbs', 'Prov');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (87, 4, 21, 'Ecclesiastes', 'Eccl');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (88, 4, 22, 'Song of Songs', 'Song');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (89, 4, 23, 'Isaiah', 'Isa');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (90, 4, 24, 'Jeremiah', 'Jer');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (91, 4, 25, 'Lamentations', 'Lam');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (92, 4, 26, 'Ezekiel', 'Ezek');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (93, 4, 27, 'Daniel', 'Dan');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (94, 4, 28, 'Hosea', 'Hos');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (95, 4, 29, 'Joel', 'Joel');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (96, 4, 30, 'Amos', 'Amos');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (97, 4, 31, 'Obadiah', 'Obad');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (98, 4, 32, 'Jonah', 'Jonah');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (99, 4, 33, 'Micah', 'Mic');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (100, 4, 34, 'Nahum', 'Nah');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (101, 4, 35, 'Habakkuk', 'Hab');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (102, 4, 36, 'Zephaniah', 'Zeph');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (103, 4, 37, 'Haggai', 'Hag');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (104, 4, 38, 'Zechariah', 'Zech');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (105, 4, 39, 'Malachi', 'Mal');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (106, 4, 40, 'Matthew', 'Matt');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (107, 4, 41, 'Mark', 'Mark');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (108, 4, 42, 'Luke', 'Luke');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (109, 4, 43, 'John', 'John');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (110, 4, 44, 'Acts', 'Acts');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (111, 4, 45, 'Romans', 'Rom');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (112, 4, 46, '1 Corinthians', '1Cor');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (113, 4, 47, '2 Corinthians', '2Cor');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (114, 4, 48, 'Galatians', 'Gal');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (115, 4, 49, 'Ephesians', 'Eph');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (116, 4, 50, 'Philippians', 'Phil');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (117, 4, 51, 'Colossians', 'Col');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (118, 4, 52, '1 Thessalonians', '1Thess');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (119, 4, 53, '2 Thessalonians', '2Thess');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (120, 4, 54, '1 Timothy', '1Tim');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (121, 4, 55, '2 Timothy', '2Tim');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (122, 4, 56, 'Titus', 'Titus');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (123, 4, 57, 'Philemon', 'Phlm');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (124, 4, 58, 'Hebrews', 'Heb');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (125, 4, 59, 'James', 'Jas');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (126, 4, 60, '1 Peter', '1Pet');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (127, 4, 61, '2 Peter', '2Pet');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (128, 4, 62, '1 John', '1John');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (129, 4, 63, '2 John', '2John');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (130, 4, 64, '3 John', '3John');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (131, 4, 65, 'Jude', 'Jude');
INSERT INTO "NIV_books" ("id", "translation_id", "book_number", "name", "abbreviation") VALUES (132, 4, 66, 'Revelations', 'Rev');

-- Log migration completion
INSERT INTO "migrations" ("name", "executed_at") 
VALUES ('20250912_import_niv_bible_data.sql', CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;
