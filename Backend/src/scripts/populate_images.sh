#!/bin/bash

# Image Table Population Script for Railway
# This script populates the images table with sample data for testing

set -e

echo "🖼️ Populating images table with sample data..."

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

# Check if images table exists
echo "🔍 Checking if images table exists..."
if [ -n "$DATABASE_URL" ]; then
  IMAGES_EXISTS=$(psql "$DATABASE_URL" -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'images');" 2>/dev/null || echo "f")
else
  IMAGES_EXISTS=$(psql $DB_CONNECTION -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'images');" 2>/dev/null || echo "f")
fi

if [[ $IMAGES_EXISTS != *"t"* ]]; then
  echo "❌ Images table doesn't exist. Please run migrations first:"
  echo "   npx sequelize-cli db:migrate"
  exit 1
fi

echo "✅ Images table exists, proceeding with data population..."

# Check if data already exists
if [ -n "$DATABASE_URL" ]; then
  IMAGE_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM images;" 2>/dev/null || echo "0")
else
  IMAGE_COUNT=$(psql $DB_CONNECTION -t -c "SELECT COUNT(*) FROM images;" 2>/dev/null || echo "0")
fi

IMAGE_COUNT=$(echo $IMAGE_COUNT | xargs) # trim whitespace

if [ "$IMAGE_COUNT" -gt "0" ]; then
  echo "✅ Images data already exists ($IMAGE_COUNT images), skipping population."
  exit 0
fi

echo "📊 Populating images table with sample data..."

# Insert sample image data (using placeholder S3 keys)
# In production, these would be actual S3 objects
SAMPLE_IMAGES_SQL="
INSERT INTO images (s3_key, filename, width, height, file_size_bytes, content_type, metadata, active) VALUES
('images/cards/nature-1.jpg', 'nature-1.jpg', 1920, 1080, 245760, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"peaceful\"}', true),
('images/cards/nature-2.jpg', 'nature-2.jpg', 1920, 1080, 267890, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"mountains\"}', true),
('images/cards/nature-3.jpg', 'nature-3.jpg', 1920, 1080, 189450, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"ocean\"}', true),
('images/cards/spiritual-1.jpg', 'spiritual-1.jpg', 1920, 1080, 198760, 'image/jpeg', '{\"category\": \"spiritual\", \"theme\": \"cross\"}', true),
('images/cards/spiritual-2.jpg', 'spiritual-2.jpg', 1920, 1080, 234560, 'image/jpeg', '{\"category\": \"spiritual\", \"theme\": \"church\"}', true),
('images/cards/spiritual-3.jpg', 'spiritual-3.jpg', 1920, 1080, 156780, 'image/jpeg', '{\"category\": \"spiritual\", \"theme\": \"bible\"}', true),
('images/cards/abstract-1.jpg', 'abstract-1.jpg', 1920, 1080, 178920, 'image/jpeg', '{\"category\": \"abstract\", \"theme\": \"light\"}', true),
('images/cards/abstract-2.jpg', 'abstract-2.jpg', 1920, 1080, 203450, 'image/jpeg', '{\"category\": \"abstract\", \"theme\": \"patterns\"}', true),
('images/cards/flowers-1.jpg', 'flowers-1.jpg', 1920, 1080, 287650, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"flowers\"}', true),
('images/cards/flowers-2.jpg', 'flowers-2.jpg', 1920, 1080, 298760, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"garden\"}', true),
('images/cards/sunset-1.jpg', 'sunset-1.jpg', 1920, 1080, 176540, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"sunset\"}', true),
('images/cards/sunset-2.jpg', 'sunset-2.jpg', 1920, 1080, 198320, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"golden_hour\"}', true),
('images/cards/minimalist-1.jpg', 'minimalist-1.jpg', 1920, 1080, 89760, 'image/jpeg', '{\"category\": \"abstract\", \"theme\": \"minimalist\"}', true),
('images/cards/minimalist-2.jpg', 'minimalist-2.jpg', 1920, 1080, 76540, 'image/jpeg', '{\"category\": \"abstract\", \"theme\": \"clean\"}', true),
('images/cards/clouds-1.jpg', 'clouds-1.jpg', 1920, 1080, 165430, 'image/jpeg', '{\"category\": \"nature\", \"theme\": \"sky\"}', true);
"

echo "📝 Inserting sample image records..."
if [ -n "$DATABASE_URL" ]; then
  psql "$DATABASE_URL" -c "$SAMPLE_IMAGES_SQL" -v ON_ERROR_STOP=1
else
  psql $DB_CONNECTION -c "$SAMPLE_IMAGES_SQL" -v ON_ERROR_STOP=1
fi

# Verify population
if [ -n "$DATABASE_URL" ]; then
  FINAL_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM images;" | xargs)
else
  FINAL_COUNT=$(psql $DB_CONNECTION -t -c "SELECT COUNT(*) FROM images;" | xargs)
fi

echo "📊 Images Table Summary:"
echo "   📸 Total Images: $FINAL_COUNT"
echo "   🎯 Active Images: $FINAL_COUNT"

if [ "$FINAL_COUNT" -gt "0" ]; then
  echo "🎉 Images table populated successfully!"
  echo "✅ /api/images/select endpoint should now work"
  echo ""
  echo "💡 Note: These are placeholder S3 keys. In production:"
  echo "   1. Upload actual images to your S3 bucket"
  echo "   2. Run the S3 import service to sync real images"
  echo "   3. Update s3_key values to match actual S3 objects"
else
  echo "⚠️  Warning: No images were inserted"
fi

echo "🏁 Image population completed!"
