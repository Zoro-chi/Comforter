# Environment Variables for Comforter AI Service

This file documents the required environment variables for proper operation of the Comforter AI service.

## Required Environment Variables

```
# PostgreSQL Database Connection (to access Bible data)
PG_HOST=postgres
PG_PORT=5432
PG_USER=comforter
PG_PASSWORD=your_password
PG_DATABASE=comforter

# Vector Database (Qdrant) Connection (for semantic search)
VECTOR_DB_URL=http://qdrant:6333
VECTOR_COLLECTION=bible_verses

# Redis Connection (for caching and conversation history)
REDIS_URL=redis://redis:6379/0

# Rate Limiting Configuration
RATE_LIMIT_LLM_MAX_CALLS=8
RATE_LIMIT_LLM_PERIOD=60
RATE_LIMIT_BIBLE_API_MAX_CALLS=8
RATE_LIMIT_BIBLE_API_PERIOD=60
RATE_LIMIT_USER_ACTIONS_MAX_CALLS=20
RATE_LIMIT_USER_ACTIONS_PERIOD=60

# API Configuration
API_PORT=8888
```

## Important Notes

- When running in Docker containers, use the service names as hostnames (e.g., `qdrant`, `redis`, `postgres`) not `localhost`
- When running locally (outside Docker), use `localhost` or the appropriate host address
- The `VECTOR_DB_URL` environment variable must point to the Qdrant service, not `localhost` when running in Docker
- Rate limiting is configured through environment variables (RATE_LIMIT_*). Each rate limiter needs:
  - MAX_CALLS: Maximum number of calls allowed in the period
  - PERIOD: Time period in seconds
- The RateLimiter class will automatically read these configurations from environment variables
