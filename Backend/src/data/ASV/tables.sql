-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS "ASV_verses";
DROP TABLE IF EXISTS "ASV_chapters";
DROP TABLE IF EXISTS "ASV_books";

-- Create ASV_books table using PostgreSQL syntax
CREATE TABLE "ASV_books" (
  "id" SERIAL PRIMARY KEY,
  "translation_id" INTEGER NOT NULL,
  "book_number" INTEGER NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "abbreviation" VARCHAR(10) NOT NULL,
  FOREIGN KEY ("translation_id") REFERENCES "translations"("id")
);

-- Create ASV_chapters table using PostgreSQL syntax
CREATE TABLE "ASV_chapters" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter_number" INTEGER NOT NULL,
  FOREIGN KEY ("book_id") REFERENCES "ASV_books"("id"),
  UNIQUE ("book_id", "chapter_number")
);

-- Create ASV_verses table using PostgreSQL syntax
CREATE TABLE "ASV_verses" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter" INTEGER NOT NULL, 
  "verse" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  FOREIGN KEY ("book_id", "chapter") REFERENCES "ASV_chapters"("book_id", "chapter_number")
);

-- Insert translation
INSERT INTO "translations" ("code", "name", "description", "license")
VALUES ('ASV', 'American Standard Version', 'The American Standard Version of the Bible (1901)', 'Public Domain');
