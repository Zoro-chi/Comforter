# AI-Service
This is the AI service for the Comforter app, which provides AI-driven features such as search, Q&A, personalized devotionals, and verse explanations. The AI service is responsible for processing and generating content using various AI models.

## Responsibilities
The AI service is responsible for the following tasks:
- **AI-Powered Search & Q&A** – Process natural language queries and provide scripture-backed responses.
- **Personalized Devotionals** – Generate devotionals based on user preferences and reading habits.
- **Verse Explanation & Commentary** – Provide historical, theological, and contextual insights for scriptures.
- **Speech Processing** – Convert speech to text and text to speech for voice interaction features.
- **Recommendation Systems** – Suggest relevant verses, devotionals, and study materials.

## Agent Architecture
The AI service uses a modular, agentic architecture where specialized agents work together to provide intelligent responses:

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Scripture      │     │  Devotional     │     │  Commentary     │
│  Search Agent   │     │  Creator Agent  │     │  Agent          │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                      │                       │
         └──────────┬──────────┬───────────────────────┘
                    │          │
             ┌──────▼──────────▼──────┐     ┌─────────────────┐
             │  Orchestrator Agent    │◄────┤  User Profile   │
             └───────────────────────┬┘     │  Agent          │
                         │           │      └─────────────────┘
                ┌────────▼───────┐   │      ┌─────────────────┐
                │  Prayer        │   └─────►│  Study Guide    │
                │  Assistant     │          │  Agent          │
                └────────────────┘          └─────────────────┘
```

### Agent Components
- **Orchestrator Agent**: Central coordinator that routes requests to specialized agents
- **Scripture Search Agent**: Handles Bible search queries using PostgreSQL full-text search
- **Devotional Creator Agent**: Generates personalized devotionals
- **Commentary Agent**: Provides explanations and contextual insights for Bible verses
- **Prayer Assistant**: Helps structure prayers based on user input
- **Study Guide Agent**: Creates Bible study materials
- **User Profile Agent**: Manages user preferences and reading history

## Implementation Details

### Modular Agent Framework

The AI service is built on a modular agent framework that allows for:
- A common base agent interface
- Specialized agent implementations for different tasks
- Asynchronous processing for better performance
- Standardized input/output formats

### Key Implementation Features

#### LLM Function Calling
- Uses Llama 4 Scout's function calling for structured parameter extraction
- Converts natural language queries into structured search parameters
- Provides consistent outputs for agent processing

#### Orchestrator Design
- Central coordination point for all agents
- Maintains user context across agent interactions
- Routes requests to appropriate specialized agents
- Handles agent response aggregation

#### Vector-Based Bible Search
- Semantic search using text embeddings
- Similarity matching for relevant verse retrieval
- Complements traditional full-text search

### API Implementation

The service exposes a REST API built with FastAPI, providing:
- Standard request/response models
- Input validation
- Error handling
- Async request processing

### Database Integration
The system leverages PostgreSQL full-text search capabilities for efficient Bible verse retrieval:

- PostgreSQL tsvector for full-text search indexing
- Automatic index updates via database triggers
- Efficient querying with ts_rank for relevance sorting

#### Vector Database Setup

The AI service uses a Qdrant vector database for semantic search capabilities. To set up the vector database:

```bash
# From the AI directory
python setup_databases.py
```

This script will:
- Connect to the Backend's PostgreSQL database
- Extract Bible verses from all available translations (KJV, ASV, BSB)
- Generate embeddings using sentence-transformers
- Upload the vectors to the Qdrant database

To reset the vector database (e.g., after changing the embedding model):

```bash
# From the AI directory
./reset_vector_db.sh
```

### Memory Management
- Redis for short-term memory and context preservation
- User conversation history tracking
- Inter-agent communication via shared memory
- Caching of frequently accessed results

## Tech Stack
The AI service uses the following technologies:
- **Framework**: Python with FastAPI
- **AI Models**: Llama 4 Scout (17Bx16E) via Groq for intelligent responses
- **NLP**: SpaCy for text processing
- **Database**:
  - PostgreSQL with tsvector for Bible verse searching
  - Redis for shared memory and agent communication
  - Qdrant for semantic vector search
- **Deployment**: Docker Compose

## Model Selection

After evaluating various LLM options, Llama 4 Scout (17Bx16E) was selected for the AI service due to:

- **Theological Understanding**: Strong performance with biblical content and theological concepts
- **Function Calling Support**: Robust capability for implementing the agent architecture
- **Response Speed**: Excellent latency through Groq's optimized infrastructure
- **Cost Efficiency**: Lower per-token cost than comparable models with similar capabilities
- **Context Length**: 128k token context window, sufficient for analyzing extensive biblical passages
- **Mixture of Experts Architecture**: Provides higher quality responses for specialized theological queries

This model provides the optimal balance between quality, performance, and cost for a Bible-focused application.

## API Endpoints
The AI service exposes the following endpoints:

- POST `/api/ai/search` - Bible search
- GET `/api/ai/devotionals/:userId` - Get personalized devotionals
- GET `/api/ai/explanation/:verseId` - Get verse explanations
- POST `/api/ai/prayer` - Generate prayers
- POST `/api/ai/study-guide` - Create study guides

## Development Guide
To add a new agent to the system:
1. Create a new class that inherits from BaseAgent
2. Implement the async process() method
3. Register the agent with the Orchestrator

## Deployment
The service is deployed using Docker Compose:

```yaml
version: '3.8'

services:
  ai-service:
    build: ./AI
    ports:
      - "8000:8000"
    environment:
      - GROQ_API_KEY=${GROQ_API_KEY}
      - BIBLE_API_URL=${BIBLE_API_URL}
      - REDIS_URL=redis://redis:6379/0
      - VECTOR_DB_URL=http://vector-db:6333
    depends_on:
      - redis
      - vector-db
      - postgres
    volumes:
      - ./AI:/app
    restart: unless-stopped
    
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    restart: unless-stopped
    
  vector-db:
    image: qdrant/qdrant
    ports:
      - "6333:6333"
    volumes:
      - vector-data:/qdrant/storage
    restart: unless-stopped
    
  postgres:
    image: postgres:13
    ports:
      - "5432:5432"
    environment:
      - POSTGRES_USER=${PG_USER}
      - POSTGRES_PASSWORD=${PG_PASSWORD}
      - POSTGRES_DB=${PG_DATABASE}
    volumes:
      - ./Backend/src/data:/docker-entrypoint-initdb.d
      - postgres-data:/var/lib/postgresql/data
    restart: unless-stopped
    
volumes:
  redis-data:
  vector-data:
  postgres-data:
```