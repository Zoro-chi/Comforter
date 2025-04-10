
-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS "BSB_verses";
DROP TABLE IF EXISTS "BSB_chapters";
DROP TABLE IF EXISTS "BSB_books";

-- Create BSB_books table using PostgreSQL syntax
CREATE TABLE "BSB_books" (
  "id" SERIAL PRIMARY KEY,
  "translation_id" INTEGER NOT NULL,
  "book_number" INTEGER NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "abbreviation" VARCHAR(10) NOT NULL,
  FOREIGN KEY ("translation_id") REFERENCES "translations"("id")
);

-- Create BSB_chapters table using PostgreSQL syntax
CREATE TABLE "BSB_chapters" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter_number" INTEGER NOT NULL,
  FOREIGN KEY ("book_id") REFERENCES "BSB_books"("id"),
  UNIQUE ("book_id", "chapter_number")
);

-- Create BSB_verses table using PostgreSQL syntax
CREATE TABLE "BSB_verses" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INTEGER NOT NULL,
  "chapter" INTEGER NOT NULL, 
  "verse" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  FOREIGN KEY ("book_id", "chapter") REFERENCES "BSB_chapters"("book_id", "chapter_number")
);

-- Insert translation
INSERT INTO "translations" ("code", "name", "description", "license")
VALUES ('BSB', 'Berean Standard Bible', 'The Berean Standard Bible', 'Copyright © 2016, 2020 by Bible Hub. Used by Permission.');
