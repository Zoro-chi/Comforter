-- Drop tables if they exist with CASCADE to remove dependencies
DROP TABLE IF EXISTS "KJV_verses" CASCADE;
DROP TABLE IF EXISTS "KJV_chapters" CASCADE;
DROP TABLE IF EXISTS "KJV_books" CASCADE;
DROP TABLE IF EXISTS "translations" CASCADE;

-- Create translations table
CREATE TABLE IF NOT EXISTS "translations" (
    "translation" VARCHAR(255) PRIMARY KEY,
    "title" VARCHAR(255),
    "license" TEXT
);

-- Insert into translations table
INSERT INTO "translations" ("translation", "title", "license")
SELECT 'KJV', '# KJV: King James Version (1769) with Strongs Numbers and Morphology and CatchWords', 'GPL'
WHERE NOT EXISTS (
    SELECT 1 FROM "translations" WHERE "translation" = 'KJV'
);

-- Create KJV_books table
CREATE TABLE "KJV_books" (
    "id" SERIAL PRIMARY KEY,
    "name" VARCHAR(255),
    "abbreviation" VARCHAR(10) NOT NULL
);

-- Create KJV_chapters table
CREATE TABLE "KJV_chapters" (
    "id" SERIAL PRIMARY KEY,
    "book_id" INT,
    "chapter_number" INT,
    FOREIGN KEY ("book_id") REFERENCES "KJV_books"("id"),
    UNIQUE ("book_id", "chapter_number")
);

-- Create KJV_verses table
CREATE TABLE "KJV_verses" (
    "id" SERIAL PRIMARY KEY,
    "book_id" INT,
    "chapter" INT,
    "verse" INT,
    "text" TEXT,
    FOREIGN KEY ("book_id") REFERENCES "KJV_books"("id"),
    FOREIGN KEY ("book_id", "chapter") REFERENCES "KJV_chapters"("book_id", "chapter_number")
);