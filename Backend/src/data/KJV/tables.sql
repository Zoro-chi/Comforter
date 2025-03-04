-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS "KJV_verses";
DROP TABLE IF EXISTS "KJV_books";
DROP TABLE IF EXISTS "KJV_chapters";
DROP TABLE IF EXISTS "translations";


-- Create translations table
CREATE TABLE IF NOT EXISTS "translations" (
  "translation" VARCHAR(255) PRIMARY KEY,
  "license" TEXT
);

-- Create KJV_books table using PostgreSQL syntax
CREATE TABLE "KJV_books" (
  "id" SERIAL PRIMARY KEY,
  "name" VARCHAR(255),
  "abbreviation" VARCHAR(10)
);

-- Create KJV_chapters table using PostgreSQL syntax
CREATE TABLE "KJV_chapters" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INT,
  "chapter_number" INT,
  FOREIGN KEY ("book_id") REFERENCES "KJV_books"("id"),
  UNIQUE ("book_id", "chapter_number")
);
-- Create KJV_verses table using PostgreSQL syntax
CREATE TABLE "KJV_verses" (
  "id" SERIAL PRIMARY KEY,
  "book_id" INT NOT NULL,
  "chapter" INT NOT NULL, 
  "verse" INT NOT NULL,
  "text" TEXT NOT NULL,
  FOREIGN KEY ("book_id", "chapter") REFERENCES "KJV_chapters"("book_id", "chapter_number")
);

-- Insert translation
INSERT INTO "translations" ("translation", "license")
SELECT 'KJV', 'GPL'
WHERE NOT EXISTS (
  SELECT 1 FROM "translations" WHERE "translation" = 'KJV'
);