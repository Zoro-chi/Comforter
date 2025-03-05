-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS "KJV_verses";
DROP TABLE IF EXISTS "KJV_chapters";
DROP TABLE IF EXISTS "KJV_books";
DROP TABLE IF EXISTS "translations";

-- Create translations table
CREATE TABLE IF NOT EXISTS "translations" (
  "id" SERIAL PRIMARY KEY, 
  "code" VARCHAR(10) UNIQUE NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "license" TEXT
);

-- Create KJV_books table using PostgreSQL syntax
CREATE TABLE "KJV_books" (
  "id" SERIAL PRIMARY KEY,
  "translation_id" INTEGER NOT NULL,
  "book_number" INTEGER NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "abbreviation" VARCHAR(10) NOT NULL,
  FOREIGN KEY ("translation_id") REFERENCES "translations"("id")
);

-- Create KJV_chapters table using PostgreSQL syntax
CREATE TABLE "KJV_chapters" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter_number" INTEGER NOT NULL,
  FOREIGN KEY ("book_id") REFERENCES "KJV_books"("id"),
  UNIQUE ("book_id", "chapter_number")
);

-- Create KJV_verses table using PostgreSQL syntax
CREATE TABLE "KJV_verses" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter" INTEGER NOT NULL, 
  "verse" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  FOREIGN KEY ("book_id", "chapter") REFERENCES "KJV_chapters"("book_id", "chapter_number")
);

-- Insert translation
INSERT INTO "translations" ("code", "name", "description", "license")
VALUES ('KJV', 'King James Version', 'The Authorized King James Version of the Bible', 'GPL');