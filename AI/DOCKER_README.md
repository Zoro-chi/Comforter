# Comforter AI Services Docker Setup

This directory contains Docker configurations for running the Comforter AI services, including the ScriptureSearchAgent with vector search capabilities.

## Prerequisites

- Docker and Docker Compose installed
- Python 3.8 or higher

## Services Included

The Docker Compose setup includes:

1. **AI Service**: Runs the various AI agents for the Comforter app
2. **PostgreSQL**: Database for storing Bible texts and other structured data
3. **Qdrant**: Vector database for semantic search functionality

## Getting Started

### 1. Set up environment variables

Create a `.env` file in the AI directory with the following variables:

```
PG_HOST=postgres
PG_PORT=5432
PG_USER=user
PG_PASSWORD=password
PG_DATABASE=database_name
VECTOR_DB_URL=http://qdrant:6333
```

### 2. Start the services

```bash
cd /path/to/Comforter/AI
docker compose up --build -d
```

This will start all services defined in the `docker-compose.yml` file.

### 3. Vector database initialization

The vector database is automatically initialized during container startup by the entry-point script. You don't need to run any additional commands to set it up.

If you need to reset and rebuild the vector database (e.g., after making changes to the embedding model), you can run:

```bash
# Run directly in the AI service container
docker compose exec ai-service python setup_databases.py

# Or run locally with proper environment variables
python setup_databases.py 
```

This process may take some time as it needs to:
- Fetch all Bible verses from PostgreSQL
- Generate embeddings for each verse
- Upload the vectors and metadata to Qdrant

### 4. Test the ScriptureSearchAgent

Run the example script to test that everything works correctly:

```bash
docker compose exec ai-service python scriptureSearchAgent/example_usage.py
```

## Troubleshooting

### Vector search not available

If you see the warning "Vector search requested but not available", check:

1. Qdrant container is running: `docker compose ps qdrant`
2. Qdrant is accessible: `curl http://localhost:6333/healthz`
3. Environment variable `VECTOR_DB_URL` is set correctly
4. The Bible verses collection was created and populated in Qdrant

### Database connection issues

If database connection fails:

1. Check that PostgreSQL container is running: `docker compose ps postgres`
2. Verify database settings in the `.env` file
3. Check logs for errors: `docker compose logs postgres`

## Stopping the Services

To stop all services:

```bash
docker compose down
```

To stop and remove all data volumes (this will delete all database data):

```bash
docker compose down -v
```
