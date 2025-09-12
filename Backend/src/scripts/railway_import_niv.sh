#!/bin/bash

# Direct NIV Import for Railway
# This script imports NIV data directly after migrations have run
# Run this manually in Railway or via the entry-point.sh

set -e

echo "🔄 Starting direct NIV import for Railway..."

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
    echo "📄 Executing $description..."
    if [ -n "$DATABASE_URL" ]; then
      psql "$DATABASE_URL" -f "$file" -v ON_ERROR_STOP=1
    else
      psql $DB_CONNECTION -f "$file" -v ON_ERROR_STOP=1
    fi
    echo "✅ $description completed successfully"
  else
    echo "⚠️  Warning: $file not found, skipping $description"
    return 1
  fi
}

# Check if NIV tables exist
echo "🔍 Checking if NIV tables exist..."
if [ -n "$DATABASE_URL" ]; then
  NIV_BOOKS_EXISTS=$(psql "$DATABASE_URL" -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'NIV_books');" 2>/dev/null || echo "f")
else
  NIV_BOOKS_EXISTS=$(psql $DB_CONNECTION -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'NIV_books');" 2>/dev/null || echo "f")
fi

if [[ $NIV_BOOKS_EXISTS != *"t"* ]]; then
  echo "❌ NIV tables don't exist. Please run migrations first:"
  echo "   npx sequelize-cli db:migrate"
  exit 1
fi

echo "✅ NIV tables exist, proceeding with data import..."

# Check if data already exists
if [ -n "$DATABASE_URL" ]; then
  VERSE_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM \"NIV_verses\";" 2>/dev/null || echo "0")
else
  VERSE_COUNT=$(psql $DB_CONNECTION -t -c "SELECT COUNT(*) FROM \"NIV_verses\";" 2>/dev/null || echo "0")
fi

VERSE_COUNT=$(echo $VERSE_COUNT | xargs) # trim whitespace

if [ "$VERSE_COUNT" -gt "0" ]; then
  echo "✅ NIV data already exists ($VERSE_COUNT verses), skipping import."
  exit 0
fi

echo "📖 Importing NIV Bible data..."

# Import data in correct order
if [ -d "/app/src/data/NIV" ]; then
  # 1. Import chapters
  execute_sql "/app/src/data/NIV/chapters.sql" "NIV chapters data"
  
  # 2. Import verses (this is the big file)
  echo "📚 Importing NIV verses (this may take a few minutes)..."
  execute_sql "/app/src/data/NIV/verses.sql" "NIV verses data"
  
  # 3. Update search vectors
  echo "🔍 Updating full-text search vectors..."
  if [ -n "$DATABASE_URL" ]; then
    psql "$DATABASE_URL" -c "UPDATE \"NIV_verses\" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;" -v ON_ERROR_STOP=1
  else
    psql $DB_CONNECTION -c "UPDATE \"NIV_verses\" SET tsvector = to_tsvector('english', text) WHERE tsvector IS NULL;" -v ON_ERROR_STOP=1
  fi
  
else
  echo "❌ NIV data directory not found at /app/src/data/NIV"
  exit 1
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
echo "   📚 Books: $BOOK_COUNT"
echo "   📖 Chapters: $CHAPTER_COUNT" 
echo "   📝 Verses: $VERSE_COUNT"

if [ "$BOOK_COUNT" -eq "66" ] && [ "$VERSE_COUNT" -gt "30000" ]; then
  echo "🎉 NIV Bible data imported successfully!"
  echo "✅ Vector search is now enabled for NIV translation"
else
  echo "⚠️  Warning: Import may be incomplete. Expected 66 books and ~31,000 verses."
  echo "   Actual: $BOOK_COUNT books, $VERSE_COUNT verses"
fi

echo "🏁 NIV import completed!"
