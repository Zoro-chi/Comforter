#!/bin/bash
set -e

# # Wait for PostgreSQL to be ready
# echo "Waiting for PostgreSQL..."
# until pg_isready -h postgres -p 5432 -U comforter; do
#   echo "PostgreSQL is unavailable - retrying..."
#   sleep 2
# done
# echo "PostgreSQL is up and running!"

# # Wait for MongoDB to be ready
# echo "Waiting for MongoDB..."
# # Using mongosh to check if MongoDB server is responding
# until mongosh --quiet --eval "db.runCommand({ ping: 1 })" mongo:27017/test > /dev/null 2>&1; do
#   echo "MongoDB is unavailable - retrying..."
#   sleep 2
# done
# echo "MongoDB is up and running!"

# # Function to check if database is already initialized
# check_db_initialized() {
#   echo "Checking if PostgreSQL database is already initialized..."
  
#   # Export password for psql commands
#   export PGPASSWORD=comforter_password
  
#   # Try to select from a key table that would only exist if our setup has been completed
#   RESULT=$(psql -h postgres -U comforter -d comforter -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'translations');")
  
#   if [[ $RESULT == *"t"* ]]; then
#     echo "Database is already initialized. Bible data tables exist."
#     return 0
#   else
#     echo "Database needs initialization. Bible data tables do not exist."
#     return 1
#   fi
# }

# # Prepare SQL files for database initialization
# prepare_sql_files() {
#   echo "Preparing SQL files for database initialization..."
  
#   # Create a directory for SQL files in the postgres container
#   mkdir -p /tmp/sql_files
  
#   # Copy the SQL files to the temporary directory
#   for translation in KJV ASV BSB; do
#     echo "Preparing $translation files..."
#     cp -r /app/src/data/$translation /tmp/sql_files/
#   done
  
#   # Copy setup SQL files
#   cp /app/src/data/setup_database.sql /tmp/sql_files/
#   cp /app/src/data/create_books_view.sql /tmp/sql_files/
  
#   echo "SQL files prepared successfully."
# }

# # Initialize the database with Bible data
# initialize_database() {
#   echo "Initializing database with Bible data..."
  
#   # Make sure SQL files are ready
#   prepare_sql_files
  
#   # Export password for psql commands
#   export PGPASSWORD=comforter_password
  
#   # Drop existing tables if they exist for a clean start
#   echo "Dropping existing tables if they exist..."
#   psql -h postgres -U comforter -d comforter -c 'DROP TABLE IF EXISTS "bookmarks", "notes", "highlights", "BSB_verses", "BSB_chapters", "BSB_books", "ASV_verses", "ASV_chapters", "ASV_books", "KJV_verses", "KJV_chapters", "KJV_books", "translations";'
  
#   echo "Creating tables and loading Bible data..."
  
#   # Process each translation
#   for translation in KJV ASV BSB; do
#     echo "Processing $translation translation..."
#     psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/tables.sql
#     psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/books.sql
#     psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/chapters.sql
#     psql -h postgres -U comforter -d comforter -f /tmp/sql_files/$translation/verses.sql
#   done
  
#   # Run additional setup scripts
#   echo "Running additional setup scripts..."
#   psql -h postgres -U comforter -d comforter -f /tmp/sql_files/setup_database.sql
#   psql -h postgres -U comforter -d comforter -f /tmp/sql_files/create_books_view.sql
  
#   echo "Database initialized successfully!"
# }

# # Main execution flow
# if check_db_initialized; then
#   echo "Database is already set up, skipping initialization."
# else
#   echo "Database needs setup, proceeding with initialization..."
#   initialize_database
# fi

# # Run the Node.js application
# echo "Starting Backend service..."
# exec node dist/index.js


# Helper: mask credentials in a URI for logging
mask_uri() {
  echo "$1" | sed -E 's#(mongodb?://)([^:]+):([^@]+)@#\1<user>:<redacted>@#'
}

# PostgreSQL connection settings (use Railway DATABASE_URL if available)
if [ -n "$DATABASE_URL" ]; then
  # Extract components from DATABASE_URL for pg_isready check
  PGHOST=$(echo "$DATABASE_URL" | sed -n 's/.*@\([^:]*\):.*/\1/p')
  PGPORT=$(echo "$DATABASE_URL" | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
  PGUSER=$(echo "$DATABASE_URL" | sed -n 's/.*\/\/\([^:]*\):.*/\1/p')
  export DATABASE_URL
else
  # Fallback to individual env vars
  PGHOST="${PGHOST:-postgres}"
  PGPORT="${PGPORT:-5432}"
  PGUSER="${PGUSER:-comforter}"
  PGPASSWORD="${PGPASSWORD:-comforter_password}"
  PGDATABASE="${PGDATABASE:-comforter}"
  export PGPASSWORD
fi

# Wait for PostgreSQL to be ready
echo "Waiting for PostgreSQL at ${PGHOST}:${PGPORT}..."
if command -v pg_isready >/dev/null 2>&1; then
  until pg_isready -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" >/dev/null 2>&1; do
    echo "PostgreSQL is unavailable - retrying..."
    sleep 2
  done
else
  echo "pg_isready not found; skipping PostgreSQL readiness check"
fi
echo "PostgreSQL is ready!"

# MongoDB connection settings (prefer full URI)
MONGO_URI="${MONGO_URI:-}"
# Skip MongoDB check entirely if MONGO_URI not set
if [ -n "$MONGO_URI" ]; then
  echo "Waiting for MongoDB..."
  safe=$(mask_uri "$MONGO_URI")
  echo "[mongo] using MONGO_URI: $safe"
  if command -v mongosh >/dev/null 2>&1; then
    until mongosh "$MONGO_URI" --quiet --eval "db.runCommand({ ping: 1 })" >/dev/null 2>&1; do
      echo "MongoDB is unavailable - retrying..."
      sleep 2
    done
    echo "MongoDB is ready!"
  else
    echo "mongosh not found; skipping MongoDB readiness check"
  fi
else
  echo "MONGO_URI not set; skipping MongoDB readiness check"
fi

# Function to check if database is already initialized
check_db_initialized() {
  echo "Checking if PostgreSQL database is already initialized..."
  # Use DATABASE_URL if available, otherwise fallback to individual vars
  if [ -n "$DATABASE_URL" ]; then
    RESULT=$(psql "$DATABASE_URL" -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'translations');" 2>/dev/null || echo "f")
  else
    RESULT=$(psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'translations');" 2>/dev/null || echo "f")
  fi
  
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
  mkdir -p /tmp/sql_files
  for translation in KJV ASV BSB NIV; do
    echo "Preparing $translation files..."
    if [ -d "/app/src/data/$translation" ]; then
      cp -r "/app/src/data/$translation" "/tmp/sql_files/"
    else
      echo "Warning: /app/src/data/$translation not found, skipping."
    fi
  done

  if [ -f /app/src/data/setup_database.sql ]; then
    cp /app/src/data/setup_database.sql /tmp/sql_files/
  fi
  if [ -f /app/src/data/create_books_view.sql ]; then
    cp /app/src/data/create_books_view.sql /tmp/sql_files/
  fi
  echo "SQL files prepared successfully."
}

# Initialize the database with Bible data
initialize_database() {
  echo "Initializing database with Bible data..."
  prepare_sql_files

  echo "Dropping existing tables if they exist..."
  if [ -n "$DATABASE_URL" ]; then
    psql "$DATABASE_URL" -c 'DROP TABLE IF EXISTS "bookmarks", "notes", "highlights", "NIV_verses", "NIV_chapters", "NIV_books", "BSB_verses", "BSB_chapters", "BSB_books", "ASV_verses", "ASV_chapters", "ASV_books", "KJV_verses", "KJV_chapters", "KJV_books", "translations";'
  else
    psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -c 'DROP TABLE IF EXISTS "bookmarks", "notes", "highlights", "NIV_verses", "NIV_chapters", "NIV_books", "BSB_verses", "BSB_chapters", "BSB_books", "ASV_verses", "ASV_chapters", "ASV_books", "KJV_verses", "KJV_chapters", "KJV_books", "translations";'
  fi

  echo "Creating tables and loading Bible data..."
  for translation in KJV ASV BSB NIV; do
    echo "Processing $translation translation..."
    if [ -f "/tmp/sql_files/$translation/tables.sql" ]; then
      if [ -n "$DATABASE_URL" ]; then
        psql "$DATABASE_URL" -f "/tmp/sql_files/$translation/tables.sql"
      else
        psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f "/tmp/sql_files/$translation/tables.sql"
      fi
    fi
    if [ -f "/tmp/sql_files/$translation/books.sql" ]; then
      if [ -n "$DATABASE_URL" ]; then
        psql "$DATABASE_URL" -f "/tmp/sql_files/$translation/books.sql"
      else
        psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f "/tmp/sql_files/$translation/books.sql"
      fi
    fi
    if [ -f "/tmp/sql_files/$translation/chapters.sql" ]; then
      if [ -n "$DATABASE_URL" ]; then
        psql "$DATABASE_URL" -f "/tmp/sql_files/$translation/chapters.sql"
      else
        psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f "/tmp/sql_files/$translation/chapters.sql"
      fi
    fi
    if [ -f "/tmp/sql_files/$translation/verses.sql" ]; then
      if [ -n "$DATABASE_URL" ]; then
        psql "$DATABASE_URL" -f "/tmp/sql_files/$translation/verses.sql"
      else
        psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f "/tmp/sql_files/$translation/verses.sql"
      fi
    fi
  done

  # Run additional setup scripts if present
  echo "Running additional setup scripts..."
  if [ -f /tmp/sql_files/setup_database.sql ]; then
    if [ -n "$DATABASE_URL" ]; then
      psql "$DATABASE_URL" -f /tmp/sql_files/setup_database.sql
    else
      psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f /tmp/sql_files/setup_database.sql
    fi
  fi
  if [ -f /tmp/sql_files/create_books_view.sql ]; then
    if [ -n "$DATABASE_URL" ]; then
      psql "$DATABASE_URL" -f /tmp/sql_files/create_books_view.sql
    else
      psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f /tmp/sql_files/create_books_view.sql
    fi
  fi

  echo "Database initialized successfully!"
}

# Function to run Sequelize migrations
run_migrations() {
  echo "Running Sequelize migrations..."
  
  # Check if we have migrations to run
  if [ ! -d "/app/migrations" ] || [ -z "$(ls -A /app/migrations 2>/dev/null)" ]; then
    echo "No migrations directory or migrations found, skipping..."
    return 0
  fi
  
  # Run pending migrations
  echo "Executing pending migrations..."
  if command -v npx >/dev/null 2>&1; then
    cd /app
    npx sequelize-cli db:migrate --config src/config/config.js --migrations-path migrations
    if [ $? -eq 0 ]; then
      echo "Migrations completed successfully!"
    else
      echo "Warning: Some migrations may have failed, but continuing startup..."
    fi
  else
    echo "sequelize-cli not found, skipping migrations"
  fi
}

# Main execution flow
if check_db_initialized; then
  echo "Database is already set up, skipping initialization."
else
  echo "Database needs setup, proceeding with initialization..."
  initialize_database
fi

# Run Sequelize migrations (creates/updates tables defined in models)
run_migrations

# Import NIV Bible data if needed
import_niv_data() {
  echo "Checking if NIV data import is needed..."
  
  # Check if NIV verses exist
  if [ -n "$DATABASE_URL" ]; then
    NIV_VERSE_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM \"NIV_verses\";" 2>/dev/null || echo "0")
  else
    NIV_VERSE_COUNT=$(psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -t -c "SELECT COUNT(*) FROM \"NIV_verses\";" 2>/dev/null || echo "0")
  fi
  
  NIV_VERSE_COUNT=$(echo $NIV_VERSE_COUNT | xargs) # trim whitespace
  
  if [ "$NIV_VERSE_COUNT" -gt "0" ]; then
    echo "NIV data already exists ($NIV_VERSE_COUNT verses), skipping import."
    return 0
  fi
  
  echo "NIV data missing, attempting to import..."
  if [ -f "/app/src/scripts/railway_import_niv.sh" ]; then
    chmod +x /app/src/scripts/railway_import_niv.sh
    /app/src/scripts/railway_import_niv.sh
  elif [ -f "/app/src/scripts/import_niv_data.sh" ]; then
    chmod +x /app/src/scripts/import_niv_data.sh
    /app/src/scripts/import_niv_data.sh
  else
    echo "NIV import script not found, skipping NIV data import."
  fi
}

# Import NIV data after migrations
import_niv_data

# Run the Node.js application
echo "Starting Backend service..."
exec node dist/index.js