#!/bin/bash

# NIV Bible Data Import Script
# This script imports NIV Bible data into PostgreSQL database
# Run this after the main NIV migration has created the tables

set -e

echo "Starting NIV Bible data import..."

# Database connection settings
if [ -n "$DATABASE_URL" ]; then
  echo "Using DATABASE_URL for connection"
  DB_CONNECTION="$DATABASE_URL"
else
  # Fallback to individual env vars
  PGHOST="${PGHOST:-postgres}"
  PGPORT="${PGPORT:-5432}"
  PGUSER="${PGUSER:-comforter}"
  PGPASSWORD="${PGPASSWORD:-comforter_password}"
  PGDATABASE="${PGDATABASE:-comforter}"
  export PGPASSWORD
  DB_CONNECTION="-h $PGHOST -p $PGPORT -U $PGUSER -d $PGDATABASE"
fi

# Function to execute SQL file
execute_sql() {
  local file=$1
  local description=$2
  
  if [ -f "$file" ]; then
    echo "Executing $description..."
    if [ -n "$DATABASE_URL" ]; then
      psql "$DATABASE_URL" -f "$file"
    else
      psql $DB_CONNECTION -f "$file"
    fi
    echo "✅ $description completed successfully"
  else
    echo "⚠️  Warning: $file not found, skipping $description"
  fi
}

# Check if NIV tables exist
echo "Checking if NIV tables exist..."
if [ -n "$DATABASE_URL" ]; then
  NIV_EXISTS=$(psql "$DATABASE_URL" -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'NIV_books');" 2>/dev/null || echo "f")
else
  NIV_EXISTS=$(psql $DB_CONNECTION -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'NIV_books');" 2>/dev/null || echo "f")
fi

if [[ $NIV_EXISTS != *"t"* ]]; then
  echo "❌ NIV tables don't exist. Please run the NIV migration first:"
  echo "   npx sequelize-cli db:migrate"
  exit 1
fi

# Import NIV data in the correct order
echo "📖 Importing NIV Bible data..."

# 1. Import chapters (depends on books, which should already be imported by migration)
execute_sql "/app/src/data/NIV/chapters.sql" "NIV chapters data"

# 2. Import verses (depends on chapters)
execute_sql "/app/src/data/NIV/verses.sql" "NIV verses data"

# Update tsvector for all NIV verses for full-text search
echo "🔍 Updating full-text search vectors for NIV verses..."
if [ -n "$DATABASE_URL" ]; then
  psql "$DATABASE_URL" -c "UPDATE \"NIV_verses\" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;"
else
  psql $DB_CONNECTION -c "UPDATE \"NIV_verses\" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;"
fi

# Verify import
echo "✅ Verifying NIV import..."
if [ -n "$DATABASE_URL" ]; then
  BOOK_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM \"NIV_books\";" | xargs)
  CHAPTER_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM \"NIV_chapters\";" | xargs)
  VERSE_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM \"NIV_verses\";" | xargs)
else
  BOOK_COUNT=$(psql $DB_CONNECTION -t -c "SELECT COUNT(*) FROM \"NIV_books\";" | xargs)
  CHAPTER_COUNT=$(psql $DB_CONNECTION -t -c "SELECT COUNT(*) FROM \"NIV_chapters\";" | xargs)
  VERSE_COUNT=$(psql $DB_CONNECTION -t -c "SELECT COUNT(*) FROM \"NIV_verses\";" | xargs)
fi

echo "📊 NIV Import Summary:"
echo "   Books: $BOOK_COUNT"
echo "   Chapters: $CHAPTER_COUNT" 
echo "   Verses: $VERSE_COUNT"

if [ "$BOOK_COUNT" -eq "66" ] && [ "$VERSE_COUNT" -gt "30000" ]; then
  echo "🎉 NIV Bible data imported successfully!"
else
  echo "⚠️  Warning: Import may be incomplete. Expected 66 books and ~31,000 verses."
fi

echo "NIV Bible data import completed!"
