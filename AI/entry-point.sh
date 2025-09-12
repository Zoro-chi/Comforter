#!/bin/bash
set -e

# # Wait for Qdrant to be ready
# echo "Waiting for Qdrant..."
# # Extract domain and port from VECTOR_DB_URL environment variable
# QDRANT_URL=${VECTOR_DB_URL:?Vector database URL not set in environment}
# until curl -s -f "${QDRANT_URL}/" > /dev/null; do
#   echo "Qdrant is unavailable at ${QDRANT_URL} - retrying..."
#   sleep 2
# done
# echo "Qdrant is up and running!"

# # Wait for PostgreSQL to be ready
# echo "Waiting for PostgreSQL..."
# # Get PostgreSQL connection details from environment variables
# PG_HOST=${PG_HOST:?Database host not set in environment}
# PG_PORT=${PG_PORT:?Database port not set in environment}
# PG_USER=${PG_USER:?Database user not set in environment}
# PG_PASSWORD=${PG_PASSWORD:?Database password not set in environment}
# PG_DATABASE=${PG_DATABASE:?Database name not set in environment}
# # Check if pg_isready is available, otherwise use a simple connection test
# if command -v pg_isready >/dev/null 2>&1; then
#   # Use pg_isready if available
#   until pg_isready -h "${PG_HOST}" -p ${PG_PORT} -U ${PG_USER}; do
#     echo "PostgreSQL is unavailable at ${PG_HOST}:${PG_PORT} - retrying..."
#     sleep 2
#   done
# else
#   # Fallback to a simple connection test using Python
#   until python -c "import asyncpg; import asyncio; asyncio.run(asyncpg.connect(host='${PG_HOST}', port=${PG_PORT}, user='${PG_USER}', password='${PG_PASSWORD}', database='${PG_DATABASE}'))" >/dev/null 2>&1; do
#     echo "PostgreSQL is unavailable at ${PG_HOST}:${PG_PORT} - retrying with Python connection test..."
#     sleep 2
#   done
# fi
# echo "PostgreSQL is up and running!"

# # Check if vector database is already initialized before seeding
# echo "Checking vector database initialization status..."
# python setup_databases.py --check
# DB_STATUS=$?

# if [ $DB_STATUS -eq 0 ]; then
#   echo "Vector database is already initialized. Skipping seeding."
# elif [ $DB_STATUS -eq 1 ]; then
#   echo "Vector database needs initialization. Starting seeding in background..."
#   (
#     echo "Setting up vector database..."
#     python setup_databases.py || {
#       echo "Vector database setup failed. API will continue without vector features."
#     }
#     echo "Database setup process completed."
#   ) &
# else
#   echo "Error checking vector database status. Starting API without seeding."
# fi

# echo "Database setup started in background. Starting API server..."

# # Run your application (example usage or a web server)
# # Get API port from environment
# API_PORT=${API_PORT:?API port not set in environment}

# if [ -f "./orchestrator_service.py" ]; then
#   # Production mode - Start the Orchestrator API server (preferred)
#   echo "Starting AI Orchestrator service..."
#   # This will keep running until stopped
#   exec python -m uvicorn orchestrator_service:app --host 0.0.0.0 --port ${API_PORT}
# elif [ -f "./api/main.py" ]; then
#   # Fallback to main API server
#   echo "Starting AI service API server..."
#   # This will keep running until stopped
#   exec python -m uvicorn api.main:app --host 0.0.0.0 --port ${API_PORT}
# elif [ -f "./scriptureSearchAgent/example_usage.py" ]; then
#   # For development/demo mode, run the example
#   echo "Running example usage script..."
#   python ./scriptureSearchAgent/example_usage.py
  
#   # Keep the container running after the script is done
#   echo "Example script completed. Keeping container alive..."
#   echo "When ready, create main.py to run a consolidated API service."
#   # Use tail -f /dev/null to keep the container running without consuming resources
#   exec tail -f /dev/null
# else
#   # Fallback if neither exists
#   echo "Neither main.py nor example script found. Keeping container alive..."
#   exec tail -f /dev/null
# fi


# Helper: mask credentials in a URI for logging
mask_uri() {
  echo "$1" | sed -E 's#(://[^:]+:)[^@]+(@)#\1<redacted>\2#'
}

# Qdrant connection settings
VECTOR_DB_URL="${VECTOR_DB_URL:-}"
VECTOR_DB_API_KEY="${VECTOR_DB_API_KEY:-}"

# PostgreSQL connection settings (use Railway DATABASE_URL if available)
if [ -n "$DATABASE_URL" ]; then
  # Extract components from DATABASE_URL for connection check
  PG_HOST=$(echo "$DATABASE_URL" | sed -n 's/.*@\([^:]*\):.*/\1/p')
  PG_PORT=$(echo "$DATABASE_URL" | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
  PG_USER=$(echo "$DATABASE_URL" | sed -n 's/.*\/\/\([^:]*\):.*/\1/p')
  PG_DATABASE=$(echo "$DATABASE_URL" | sed -n 's/.*\/\([^?]*\).*/\1/p')
  export DATABASE_URL
else
  # Fallback to individual env vars
  PG_HOST=${PG_HOST:-postgres}
  PG_PORT=${PG_PORT:-5432}
  PG_USER=${PG_USER:-comforter}
  PG_PASSWORD=${PG_PASSWORD:-}
  PG_DATABASE=${PG_DATABASE:-comforter}
fi

# API port configuration
API_PORT=${PORT:-${API_PORT:-8888}}

# Wait for Qdrant to be ready (if configured)
if [ -n "$VECTOR_DB_URL" ]; then
  echo "Waiting for Qdrant..."
  safe_url=$(mask_uri "$VECTOR_DB_URL")
  echo "Checking Qdrant at: $safe_url"
  
  # Add API key header if provided
  if [ -n "$VECTOR_DB_API_KEY" ]; then
    CURL_HEADERS="-H 'api-key: $VECTOR_DB_API_KEY'"
  else
    CURL_HEADERS=""
  fi
  
  # Try to connect to Qdrant health endpoint
  until eval "curl -s -f $CURL_HEADERS '${VECTOR_DB_URL}/health'" > /dev/null 2>&1; do
    echo "Qdrant is unavailable - retrying..."
    sleep 3
  done
  echo "Qdrant is up and running!"
else
  echo "VECTOR_DB_URL not set; skipping Qdrant readiness check"
fi

# Wait for PostgreSQL to be ready
if [ -n "$PG_HOST" ] && [ -n "$PG_PORT" ]; then
  echo "Waiting for PostgreSQL at ${PG_HOST}:${PG_PORT}..."
  
  if command -v pg_isready >/dev/null 2>&1; then
    # Use pg_isready if available
    until pg_isready -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" >/dev/null 2>&1; do
      echo "PostgreSQL is unavailable - retrying..."
      sleep 2
    done
  elif command -v python3 >/dev/null 2>&1 && python3 -c "import asyncpg" 2>/dev/null; then
    # Fallback to Python asyncpg connection test
    if [ -n "$DATABASE_URL" ]; then
      until python3 -c "import asyncpg; import asyncio; asyncio.run(asyncpg.connect('$DATABASE_URL'))" >/dev/null 2>&1; do
        echo "PostgreSQL is unavailable (asyncpg test) - retrying..."
        sleep 2
      done
    elif [ -n "$PG_PASSWORD" ]; then
      until python3 -c "import asyncpg; import asyncio; asyncio.run(asyncpg.connect(host='${PG_HOST}', port=${PG_PORT}, user='${PG_USER}', password='${PG_PASSWORD}', database='${PG_DATABASE}'))" >/dev/null 2>&1; do
        echo "PostgreSQL is unavailable (asyncpg test) - retrying..."
        sleep 2
      done
    else
      echo "No PostgreSQL password provided; skipping connection test"
    fi
  else
    echo "Neither pg_isready nor asyncpg available; skipping PostgreSQL readiness check"
  fi
  echo "PostgreSQL is ready!"
else
  echo "PostgreSQL connection details not provided; skipping readiness check"
fi

# Check if vector database is already initialized before seeding
if [ -f "setup_databases.py" ] && [ -n "$VECTOR_DB_URL" ]; then
  echo "Checking vector database initialization status..."
  if python3 setup_databases.py --check 2>/dev/null; then
    DB_STATUS=$?
    if [ $DB_STATUS -eq 0 ]; then
      echo "Vector database is already initialized. Skipping seeding."
    elif [ $DB_STATUS -eq 1 ]; then
      echo "Vector database needs initialization. Starting seeding in background..."
      (
        echo "Setting up vector database..."
        python3 setup_databases.py || {
          echo "Vector database setup failed. API will continue without vector features."
        }
        echo "Database setup process completed."
      ) &
    else
      echo "Error checking vector database status. Starting API without seeding."
    fi
  else
    echo "Unable to check vector database status. Continuing with API startup."
  fi
else
  echo "Database setup script not found or VECTOR_DB_URL not set. Skipping vector database initialization."
fi

echo "Starting AI service on port ${API_PORT}..."

# Determine which service to start (in order of preference)
if [ -f "orchestrator_service.py" ]; then
  echo "Starting AI Orchestrator service..."
  exec python3 -m uvicorn orchestrator_service:app --host 0.0.0.0 --port "${API_PORT}"
elif [ -f "api/main.py" ]; then
  echo "Starting AI service API server..."
  exec python3 -m uvicorn api.main:app --host 0.0.0.0 --port "${API_PORT}"
elif [ -f "main.py" ]; then
  echo "Starting main API service..."
  exec python3 -m uvicorn main:app --host 0.0.0.0 --port "${API_PORT}"
elif [ -f "scriptureSearchAgent/example_usage.py" ]; then
  echo "Running example usage script (development mode)..."
  python3 ./scriptureSearchAgent/example_usage.py
  echo "Example script completed. Keeping container alive for debugging..."
  exec tail -f /dev/null
else
  echo "No API service found. Available files:"
  ls -la *.py 2>/dev/null || echo "No Python files in root directory"
  echo "Keeping container alive for debugging..."
  exec tail -f /dev/null
fi