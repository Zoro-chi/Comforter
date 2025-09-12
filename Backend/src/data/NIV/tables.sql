-- Create translations table if it doesn't exist
CREATE TABLE IF NOT EXISTS "translations" (
  "id" SERIAL PRIMARY KEY,
  "code" VARCHAR(10) UNIQUE NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "license" VARCHAR(255)
);

-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS "NIV_verses";
DROP TABLE IF EXISTS "NIV_chapters";
DROP TABLE IF EXISTS "NIV_books";

-- Create NIV_books table using PostgreSQL syntax
CREATE TABLE "NIV_books" (
  "id" SERIAL PRIMARY KEY,
  "translation_id" INTEGER NOT NULL,
  "book_number" INTEGER NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "abbreviation" VARCHAR(10) NOT NULL,
  FOREIGN KEY ("translation_id") REFERENCES "translations"("id")
);

-- Create NIV_chapters table using PostgreSQL syntax
CREATE TABLE "NIV_chapters" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter_number" INTEGER NOT NULL,
  FOREIGN KEY ("book_id") REFERENCES "NIV_books"("id"),
  UNIQUE ("book_id", "chapter_number")
);

-- Create NIV_verses table using PostgreSQL syntax
CREATE TABLE "NIV_verses" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter" INTEGER NOT NULL, 
  "verse" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  FOREIGN KEY ("book_id", "chapter") REFERENCES "NIV_chapters"("book_id", "chapter_number")
);

-- Insert translation record for NIV
INSERT INTO "translations" ("code", "name", "description", "license") 
VALUES ('NIV', 'New International Version', 'The New International Version of the Bible', 'Commercial License')
ON CONFLICT ("code") DO NOTHING;
