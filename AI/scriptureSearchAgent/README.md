# Scripture Search Agent

The Scripture Search Agent is a powerful component of the Comforter app that provides intelligent Bible search capabilities. It leverages both traditional full-text search and modern vector-based semantic search techniques to help users find relevant Bible passages.

## Features

- **Keyword-Based Search**: Uses PostgreSQL's tsvector/tsquery for efficient full-text search
- **Semantic Search**: Utilizes vector embeddings for meaning-based searches
- **Hybrid Search**: Combines both approaches for comprehensive results
- **Reference Parsing**: Automatically identifies book names, chapters, and verses in queries
- **Contextual Results**: Returns complete verse information with references and rankings

## Architecture

The Scripture Search Agent is built on the BaseAgent framework and follows the standard agent pattern used throughout the Comforter application. It consists of:

1. **Request Models**: Structured input format for search queries
2. **Response Models**: Standardized output format for search results
3. **Database Integration**: 
   - **PostgreSQL**: Connects to the main Backend's database for Bible text
   - **Qdrant**: Vector database for semantic search capability
4. **Embedding Model**: Sentence transformer for generating semantic embeddings
5. **Processing Pipeline**: Request validation, preprocessing, search execution, and postprocessing

## Database Architecture

The ScriptureSearchAgent uses a two-database approach:

- **PostgreSQL**: Managed by the Backend service, contains all Bible texts and metadata
- **Qdrant Vector Database**: Managed by the AI service, contains vector embeddings for semantic search

This separation allows each service to specialize: the Backend manages structured data while the AI service handles AI-specific vector search capabilities.

## Setup

### Vector Database Setup

The vector database setup is managed through the central setup script:

```bash
# From the AI directory
python setup_databases.py
```

This centralized script will:
- Connect to the Backend's PostgreSQL database to read Bible verses
- Generate embeddings for each verse using sentence-transformers
- Store the embeddings in the Qdrant vector database

### Reset Vector Database

To reset the vector database (useful when making changes to the embedding model):

```bash
# From the AI directory
./reset_vector_db.sh
```

> **Note**: The local `init_vector_db.py` script is now deprecated in favor of the central `/AI/setup_databases.py` script, which provides consistent setup across all AI services.

### Docker Setup

The AI services with vector database can be run using Docker:

```bash
cd /path/to/Comforter/AI
docker-compose up -d
```

## Search Technologies

### PostgreSQL Full-Text Search
- Uses tsvector for efficient indexing of Bible text (provided by Backend's PostgreSQL)
- Leverages tsquery for complex search expressions
- Provides relevance ranking with ts_rank

### Vector Search with Qdrant
- Uses sentence-transformers to create semantic embeddings of Bible verses
- Enables meaning-based searches beyond exact keyword matching
- Provides similarity scores for more intuitive relevance ranking
- Handles queries like "passages about finding peace" even when "peace" isn't explicitly mentioned

### Vector-Based Semantic Search
- Utilizes sentence-transformers for generating embeddings
- Stores verse embeddings in Qdrant vector database
- Performs similarity searches based on meaning rather than exact words

## Usage

Basic usage of the Scripture Search Agent:

```python
from scripture_agent import ScriptureSearchAgent, ScriptureSearchRequest

async def search_bible():
    # Initialize the agent
    agent = ScriptureSearchAgent()
    
    # Create a search request
    request = ScriptureSearchRequest(query="What does the Bible say about love?")
    
    # Execute the search
    response = await agent.execute(request)
    
    # Process the results
    for verse in response.verses:
        print(f"{verse.reference}: {verse.text}")
```

For more examples, see [example_usage.py](./example_usage.py).

## Configuration

The Scripture Search Agent can be configured with these options:

- **embedding_model**: The sentence-transformers model to use (default: "all-MiniLM-L6-v2")
- **vector_collection**: The Qdrant collection name for Bible verses (default: "bible_verses")
- **Database Settings**: Set through environment variables:
  - PG_HOST
  - PG_PORT
  - PG_USER
  - PG_PASSWORD
  - PG_DATABASE
  - VECTOR_DB_URL

## Database Schema

The agent expects a PostgreSQL table with the following structure:

```sql
CREATE TABLE bible_verses (
    id TEXT PRIMARY KEY,
    reference TEXT NOT NULL,
    text TEXT NOT NULL,
    book_name TEXT NOT NULL,
    chapter INTEGER NOT NULL,
    verse INTEGER NOT NULL, 
    translation TEXT NOT NULL,
    search_vector TSVECTOR
);

-- Create a GIN index for efficient full-text search
CREATE INDEX idx_bible_verses_search_vector ON bible_verses USING GIN(search_vector);
```

## Vector Database

For semantic search, the agent uses a Qdrant collection with:
- Vector dimension: 384 (for all-MiniLM-L6-v2)
- Payload fields: id, reference, text, book_name, chapter, verse, translation

## Dependencies

- **asyncpg**: For PostgreSQL database connections
- **sentence-transformers**: For generating text embeddings
- **qdrant-client**: For vector database operations
- **pydantic**: For request/response modeling
- **numpy**: For vector operations

## Example Queries

The agent can handle various query types:

- **Reference Queries**: "John 3:16", "Genesis 1:1-3"
- **Keyword Queries**: "love your neighbor", "faith hope love"
- **Semantic Queries**: "What does the Bible say about forgiveness?"
- **Mixed Queries**: "comfort in Psalms", "hope in difficult times in Romans"

## Integration

This agent is designed to be used with the Orchestrator Agent as part of the Comforter app's AI service.
