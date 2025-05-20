# Devotional Creator Agent

The `DevotionalCreatorAgent` generates personalized daily devotionals for the Comforter application. This specialized AI agent creates spiritually enriching content that combines scripture, reflection, prayer, and practical application, tailored to users' preferences and spiritual needs.

## Features

- **Personalized Content**: Generates devotionals based on user preferences, reading history, and theological interests
- **Scripture Integration**: Incorporates relevant Bible verses with proper context and meaning
- **Flexible Formatting**: Supports different devotional lengths and content components
- **Theological Sensitivity**: Adapts content to align with users' denominational preferences
- **Practical Application**: Includes actionable suggestions for applying biblical principles in daily life
- **Redis Caching**: Implements efficient caching for themes, scripture verses, and devotional content
- **Rate Limiting**: Protects backend resources with configurable API rate limiting

## Usage

### Basic Usage

```python
from devotionalCreatorAgent import DevotionalCreatorAgent, DevotionalRequest

# Initialize the agent
agent = DevotionalCreatorAgent()

try:
    # Create a simple request
    request = DevotionalRequest()
    request.preferred_translation = "KJV"
    request.length = "medium"  # Options: "short", "medium", "long"
    request.include_prayer = True
    request.include_reflection_questions = True

    # Execute the request
    response = await agent.execute(request)

    # Access the response
    if response.success:
        print(f"Title: {response.title}")
        print(f"Scripture References: {response.scripture_references}")
        print(f"Reflection: {response.reflection}")
        
        if response.prayer:
            print(f"Prayer: {response.prayer}")
            
        if response.reflection_questions:
            print(f"Reflection Questions: {response.reflection_questions}")
finally:
    # Always clean up resources
    await agent.cleanup()
```

> **Note:** For processing multiple requests, it's recommended to create a fresh agent instance for each request to avoid HTTP client connection issues.

### Themed Devotional

You can specify a theme and focus verses for more directed devotional content:

```python
try:
    # Create a request with a specific theme
    request = DevotionalRequest()
    request.theme = "Finding Peace in Times of Anxiety"
    request.focus_verses = ["Philippians 4:6-7", "John 14:27", "Isaiah 26:3"]
    request.theological_focus = "peace"
    request.preferred_translation = "KJV"
    request.length = "medium"

    # Execute the request
    response = await agent.execute(request)
finally:
    # Always clean up resources
    await agent.cleanup()
```

### Personalized Devotional

For a fully personalized devotional, you can include user preferences and reading history:

```python
# Create user preferences
user_preferences = {
    "denomination": "Baptist",
    "interests": ["prayer", "family", "spiritual growth"],
    "favorite_books": ["Psalms", "John", "Romans"],
    "reading_level": "intermediate",
    "devotional_style": "practical"
}

# Recent reading history to avoid repetition
reading_history = [
    {
        "date": "2025-05-15",
        "title": "God's Faithfulness",
        "verses": ["Lamentations 3:22-23"]
    },
    {
        "date": "2025-05-14",
        "title": "The Fruit of the Spirit",
        "verses": ["Galatians 5:22-23"]
    }
]

try:
    # Create a personalized request
    request = DevotionalRequest(
        user_id="user123",
        user_preferences=user_preferences,
        reading_history=reading_history,
        preferred_translation="KJV",
        length="long"
    )

    # Execute the request
    response = await agent.execute(request)
finally:
    # Always clean up resources
    await agent.cleanup()
```

## Verse of the Day Feature

The `DevotionalCreatorAgent` includes a robust Verse of the Day functionality that:

- Selects a contextually appropriate Bible verse based on the current date
- Detects special days and religious holidays using the `holidays` library
- Provides commentary and spiritual insights related to the verse
- Supports different Bible translations
- Efficiently caches results to optimize performance

### Using Verse of the Day

```python
from devotionalCreatorAgent import DevotionalCreatorAgent

# Initialize the agent
agent = DevotionalCreatorAgent()

try:
    # Get the verse of the day
    response = await agent.get_verse_of_the_day(translation="KJV")
    
    # Access the response
    if response.success:
        print(f"Date: {response.date}")
        if response.special_day:
            print(f"Special Day: {response.special_day}")
        print(f"Reference: {response.verse_reference}")
        print(f"Verse: {response.verse_text}")
        print(f"Translation: {response.translation}")
        print(f"Commentary: {response.commentary}")
finally:
    # Always clean up resources
    await agent.cleanup()
```

### Features of VerseOfTheDaySelector

The agent uses a dedicated `VerseOfTheDaySelector` class that:

- Detects over 10 different types of special days and holidays
- Uses the `dateutil` library to accurately calculate Easter and related religious holidays
- Maintains an extensive collection of themed Bible verses for special days
- Selects verses that are contextually relevant to the specific occasion
- Falls back to inspirational verses for regular days
- Uses consistent random selection based on the date for a stable daily verse

### Response Model

```python
class VerseOfTheDayResponse(AgentResponse):
    # Core content
    date: str = ""
    verse_reference: str = ""
    verse_text: str = ""
    translation: str = ""
    
    # Commentary and context
    commentary: str = ""
    special_day: Optional[str] = None
    
    # Additional information
    theme: Optional[str] = None
    related_verses: List[str] = Field(default_factory=list)
    application: Optional[str] = None
```

## Response Structure

The response from the `DevotionalCreatorAgent` includes the following components:

```python
class DevotionalResponse:
    # Core devotional content
    title: str                        # Title of the devotional
    date: str                         # Date in YYYY-MM-DD format
    theme: str                        # Theme of the devotional
    scripture_references: List[str]   # List of scripture references
    scripture_text: Dict[str, str]    # Dictionary mapping references to verse text
    reflection: str                   # Main devotional content
    
    # Optional components
    prayer: Optional[str]             # Prayer related to the theme
    reflection_questions: Optional[List[str]]  # Questions for further reflection
    application: Optional[str]        # Practical application suggestion
    
    # Metadata
    estimated_reading_time: Optional[int]  # Estimated reading time in minutes
    theological_focus: Optional[str]  # Main theological focus
```

## Implementation Details

### Devotional Creation Process

The `DevotionalCreatorAgent` follows these steps to create personalized devotionals:

1. **Theme Determination**: Selects a theme based on user preferences or generates one if not specified
2. **Scripture Selection**: Retrieves relevant scripture verses either from specified focus verses or by searching based on the theme
3. **Content Generation**: Uses Llama 4 Scout to generate the devotional content, including reflection, prayer, and questions
4. **Response Formatting**: Structures all components into a standardized response format

### Redis Caching and Performance

The DevotionalCreatorAgent implements several Redis-based optimizations:

1. **Multi-level Caching**:
   - **Theme Cache**: Stores generated devotional themes (30-day TTL)
   - **Scripture Cache**: Stores retrieved Bible verses (7-day TTL)
   - **Devotional Cache**: Stores complete devotional content (14-day TTL)

2. **Rate Limiting**:
   - Protects backend LLM APIs from excessive requests
   - Falls back to graceful degradation when limits are reached
   - Configurable limits (default: 50 requests per minute)

3. **Cache Keys**:
   - Theme caching: Based on theological focus, denomination, and user interests
   - Scripture caching: Based on verse references and translation
   - Devotional caching: Based on theme, scriptures, length preferences, and user configuration

4. **Resource Management**:
   - Properly closes Redis connections during cleanup
   - Implements proper async context management

### Dependencies

- **ScriptureSearchAgent**: Used for finding relevant Bible verses and retrieving scripture text
- **Groq API Client**: For LLM-based content generation using Llama 4 Scout
- **PostgreSQL**: Database containing Bible verses (accessed through ScriptureSearchAgent)
- **Vector Database (Qdrant)**: For semantic search functionality (used by ScriptureSearchAgent)
- **Redis**: For caching and rate limiting services

### Environment Setup

The agent requires the following environment variables:

```
# API Keys
GROQ_API_KEY=your_groq_api_key_here

# Model Configuration
COMMENTARY_AGENT_MODEL=meta-llama/llama-4-scout-17b-16e-instruct

# Database Configuration
PG_HOST=localhost  # Use localhost for local development
PG_PORT=5432
PG_USER=comforter
PG_PASSWORD=comforter_password
PG_DATABASE=comforter

# Vector Database Configuration
VECTOR_DB_URL=http://localhost:6333  # Use localhost for local development
VECTOR_COLLECTION=bible_verses
```

For Docker environments, use container names instead of localhost:
```
PG_HOST=backend-postgres-1
VECTOR_DB_URL=http://qdrant:6333
```

## Example

See the included `example_usage.py` file for complete working examples of how to use this agent to generate different types of devotionals.

## Scripture Verse Range Handling

The DevotionalCreatorAgent now properly handles verse ranges in scripture references:

1. **Single Verse References**: Standard format like "John 3:16"
2. **Verse Range References**: Format like "James 1:5-8" or "Psalm 23:1-6"
3. **Multiple Verse References**: Comma-separated like "John 3:16, Romans 8:28"

When using verse ranges:
- The agent properly retrieves all verses in the specified range
- The content is properly displayed in the devotional
- No "[Text not available]" errors are shown

Example of using verse ranges:

```python
try:
    # Create a request with verse ranges
    request = DevotionalRequest()
    request.focus_verses = ["James 1:5-8", "Psalm 23:1-3"]
    request.preferred_translation = "KJV"
    request.length = "medium"

    # Execute the request
    response = await agent.execute(request)
    
    # All verses in the ranges will be properly included
    print(f"Scripture References: {response.scripture_references}")
    print(f"Scripture Text: {response.scripture_text}")
finally:
    # Always clean up resources
    await agent.cleanup()
```

## Resource Management

The DevotionalCreatorAgent implements proper resource management for database connections:

1. **Connection Handling**: The agent checks and establishes database connections as needed
2. **Resource Cleanup**: Always call `await agent.cleanup()` when done with the agent to properly close database connections
3. **Try/Finally Pattern**: Use try/finally blocks to ensure resources are cleaned up even if errors occur

Example of proper resource management:

```python
# Initialize the agent
agent = DevotionalCreatorAgent()

try:
    # Execute requests here
    response = await agent.execute(request)
    # Process response...
finally:
    # Always clean up resources when done
    await agent.cleanup()
```

## Troubleshooting

If you encounter a "nodename nor servname provided" error when connecting to databases, ensure:

1. The database services (PostgreSQL and Qdrant) are running
2. The environment variables are correctly set for your environment (Docker vs local)
3. For local development, use `localhost` instead of Docker container names
