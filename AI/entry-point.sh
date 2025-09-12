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

# Configuration
VECTOR_DB_URL="${VECTOR_DB_URL:-}"
VECTOR_DB_API_KEY="${VECTOR_DB_API_KEY:-}"
DATABASE_URL="${DATABASE_URL:-}"
BACKEND_URL="${BACKEND_URL:-}"
API_PORT=${PORT:-${API_PORT:-8888}}

echo "🚀 Starting AI Service initialization..."
echo "Port: $API_PORT"

# Validate critical environment variables
if [ -z "$BACKEND_URL" ]; then
  echo "❌ Warning: BACKEND_URL not set. Devotional generation may fail."
elif [[ ! "$BACKEND_URL" =~ ^https?:// ]]; then
  echo "❌ Error: BACKEND_URL must include http:// or https:// protocol"
  echo "Current value: $BACKEND_URL"
  echo "Example: https://your-backend.railway.app"
  exit 1
else
  echo "✅ Backend URL configured: $(mask_uri "$BACKEND_URL")"
fi

# Check Qdrant connection (non-blocking)
if [ -n "$VECTOR_DB_URL" ]; then
  echo "🔍 Testing Qdrant connection..."
  safe_url=$(mask_uri "$VECTOR_DB_URL")
  echo "Qdrant URL: $safe_url"
  
  # Determine health endpoint
  if [[ "$VECTOR_DB_URL" == *".qdrant.cloud"* ]]; then
    HEALTH_ENDPOINT="${VECTOR_DB_URL}/collections"
    CURL_HEADERS=""
    if [ -n "$VECTOR_DB_API_KEY" ]; then
      CURL_HEADERS="-H 'api-key: ${VECTOR_DB_API_KEY}'"
    fi
  else
    HEALTH_ENDPOINT="${VECTOR_DB_URL}/health"
    CURL_HEADERS=""
    if [ -n "$VECTOR_DB_API_KEY" ]; then
      CURL_HEADERS="-H 'api-key: ${VECTOR_DB_API_KEY}'"
    fi
  fi
  
  # Test connection (max 3 attempts, then continue)
  QDRANT_CONNECTED=false
  for i in 1 2 3; do
    echo "Qdrant connection attempt $i/3..."
    if eval "curl -s -f --max-time 5 --connect-timeout 3 $CURL_HEADERS '$HEALTH_ENDPOINT'" > /dev/null 2>&1; then
      echo "✅ Qdrant connected successfully!"
      QDRANT_CONNECTED=true
      break
    else
      echo "⏳ Qdrant connection attempt $i failed"
      if [ $i -lt 3 ]; then
        sleep 2
      fi
    fi
  done
  
  if [ "$QDRANT_CONNECTED" = "false" ]; then
    echo "⚠️  Warning: Qdrant connection failed after 3 attempts"
    echo "   Vector search will be disabled in the application"
    echo "   AI service will continue without vector database functionality"
  fi
else
  echo "⚠️  VECTOR_DB_URL not set - vector search will be disabled"
fi

# Check PostgreSQL connection (non-blocking)
if [ -n "$DATABASE_URL" ]; then
  echo "🔍 Testing PostgreSQL connection..."
  safe_db_url=$(mask_uri "$DATABASE_URL")
  echo "Database URL: $safe_db_url"
  
  if command -v python3 >/dev/null 2>&1; then
    if python3 -c "import asyncpg; import asyncio; asyncio.run(asyncpg.connect('$DATABASE_URL'))" >/dev/null 2>&1; then
      echo "✅ PostgreSQL connected successfully!"
    else
      echo "⚠️  Warning: PostgreSQL connection failed"
    fi
  else
    echo "⚠️  Python3 not available for database testing"
  fi
else
  echo "⚠️  DATABASE_URL not set"
fi

echo ""
echo "🎯 Starting AI service on port ${API_PORT}..."

# Determine which service to start
if [ -f "orchestrator_service.py" ]; then
  echo "📡 Starting AI Orchestrator service..."
  exec python3 -m uvicorn orchestrator_service:app --host 0.0.0.0 --port "${API_PORT}"
elif [ -f "api/main.py" ]; then
  echo "🤖 Starting AI API server..."
  exec python3 -m uvicorn api.main:app --host 0.0.0.0 --port "${API_PORT}"
elif [ -f "main.py" ]; then
  echo "🚀 Starting main API service..."
  exec python3 -m uvicorn main:app --host 0.0.0.0 --port "${API_PORT}"
else
  echo "❌ No API service file found!"
  echo "Available Python files:"
  ls -la *.py 2>/dev/null || echo "No Python files in root directory"
  echo "Keeping container alive for debugging..."
  exec tail -f /dev/null
fi