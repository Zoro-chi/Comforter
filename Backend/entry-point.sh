#!/bin/bash
set -e

# Wait for PostgreSQL to be ready
echo "Waiting for PostgreSQL..."
until pg_isready -h postgres -p 5432 -U comforter; do
  echo "PostgreSQL is unavailable - retrying..."
  sleep 2
done
echo "PostgreSQL is up and running!"

# Wait for MongoDB to be ready
echo "Waiting for MongoDB..."
# Using mongosh to check if MongoDB server is responding
until mongosh --quiet --eval "db.runCommand({ ping: 1 })" mongo:27017/test > /dev/null 2>&1; do
  echo "MongoDB is unavailable - retrying..."
  sleep 2
done
echo "MongoDB is up and running!"

# Function to check if database is already initialized
check_db_initialized() {
  echo "Checking if PostgreSQL database is already initialized..."
  
  # Export password for psql commands
  export PGPASSWORD=comforter_password
  
  # Try to select from a key table that would only exist if our setup has been completed
  RESULT=$(psql -h postgres -U comforter -d comforter -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'translations');")
  
  if [[ $RESULT == *"t"* ]]; then
    echo "Database is already initialized. Bible data tables exist."
    return 0
  else
    echo "Database needs initialization. Bible data tables do not exist."
    return 1
  fi
}

# Prepare SQL files for database initialization
prepare_sql_files() {
  echo "Preparing SQL files for database initialization..."
  
  # Create a directory for SQL files in the postgres container
  mkdir -p /tmp/sql_files
  
  # Copy the SQL files to the temporary directory
  for translation in KJV ASV BSB; do
    echo "Preparing $translation files..."
    cp -r /app/src/data/$translation /tmp/sql_files/
  done
  
  # Copy setup SQL files
  cp /app/src/data/setup_database.sql /tmp/sql_files/
  cp /app/src/data/create_books_view.sql /tmp/sql_files/
  
  echo "SQL files prepared successfully."
}

# Initialize the database with Bible data
initialize_database() {
  echo "Initializing database with Bible data..."
  
  # Make sure SQL files are ready
  prepare_sql_files
  
  # Export password for psql commands
  export PGPASSWORD=comforter_password
  
  # Drop existing tables if they exist for a clean start
  echo "Dropping existing tables if they exist..."
  psql -h postgres -U comforter -d comforter -c 'DROP TABLE IF EXISTS "bookmarks", "notes", "highlights", "BSB_verses", "BSB_chapters", "BSB_books", "ASV_verses", "ASV_chapters", "ASV_books", "KJV_verses", "KJV_chapters", "KJV_books", "translations";'
  
  echo "Creating tables and loading Bible data..."
  
  # Process each translation
  for translation in KJV ASV BSB; do
    echo "Processing $translation translation..."
    psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/tables.sql
    psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/books.sql
    psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/chapters.sql
    psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/verses.sql
  done
  
  # Run additional setup scripts
  echo "Running additional setup scripts..."
  psql -h postgres -U comforter -d comforter -f /tmp/sql_files/setup_database.sql
  psql -h postgres -U comforter -d comforter -f /tmp/sql_files/create_books_view.sql
  
  echo "Database initialized successfully!"
}

# Main execution flow
if check_db_initialized; then
  echo "Database is already set up, skipping initialization."
else
  echo "Database needs setup, proceeding with initialization..."
  initialize_database
fi

# Run the Node.js application
echo "Starting Backend service..."
exec node dist/index.js
