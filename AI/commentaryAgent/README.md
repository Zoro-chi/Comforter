# Commentary Agent

The `CommentaryAgent` provides in-depth biblical commentary and verse explanations for the Comforter application. This specialized AI agent generates comprehensive insights into Bible verses, including historical conte### Best Practices

1. **Resource Management**: Always use try/finally blocks to ensure proper cleanup of resources:
   ```python
   agent = CommentaryAgent(config=config)
   try:
       response = await agent.execute(request)
       # Process response...
   finally:
       if hasattr(agent, 'scripture_agent') and agent.scripture_agent:
           await agent.scripture_agent.disconnect()
   ```

2. **Create Fresh Agent Instances**: For multiple requests or batches of requests, create a new CommentaryAgent instance for each request to prevent HTTP client connection issues
   
3. **Error Handling**: Always check the `success` field of the response and handle potential errors gracefully
   
4. **Verse Reference Formats**: The agent supports multiple verse reference formats:
   - Single verse: "John 3:16"
   - Verse range: "Genesis 1:1-3" (now properly handles all verses in range)
   - Multiple verses: "John 3:16, Romans 8:28"
   - Chapter reference: "Psalm 23" (defaults to returning first verse)

5. **Commentary Types**: Choose the appropriate commentary type for your use case to get focused results:
   - "complete": All analysis components
   - "historical": Focus on historical context
   - "theological": Focus on theological meaning
   - "practical": Focus on practical applicationsignificance, cross-references, and practical applications.

## Features

- **Historical Context**: Provides background on the historical setting, cultural context, and original audience of Bible verses
- **Theological Analysis**: Explains the theological meaning and doctrinal significance of passages
- **Cross-References**: Identifies related Bible verses that provide additional context or expand upon the meaning
- **Practical Application**: Suggests ways to apply biblical teachings in contemporary contexts
- **Denominational Sensitivity**: Tailors commentary based on user denominational preferences

## Usage

### Basic Usage

```python
from commentaryAgent import CommentaryAgent, CommentaryRequest

# Initialize the agent
config = {
    "model_name": "meta-llama/llama-4-scout-17b-16e-instruct",
    "use_embeddings": False
}
commentary_agent = CommentaryAgent(config=config)

try:
    # Create a request for a single verse
    request = CommentaryRequest()
    request.verse_reference = "John 3:16"
    request.commentary_type = "complete"  # Options: "complete", "historical", "theological", "practical"
    request.user_preferences = {
        "denomination": "non-denominational"
    }

    # Execute the request
    response = await commentary_agent.execute(request)

    # Access the response
    if response.success:
        verse = response.verses[0]  # First verse in the response
        print(f"Verse: {verse.get('reference')} - {verse.get('text')}")
        print(f"Historical Context: {response.historical_context}")
        print(f"Theological Significance: {response.theological_significance}")
        print(f"Practical Application: {response.practical_application}")
        print(f"Commentary Summary: {response.commentary_summary}")
finally:
    # Clean up resources
    if hasattr(commentary_agent, 'scripture_agent') and commentary_agent.scripture_agent:
        await commentary_agent.scripture_agent.disconnect()
```

> **Note:** For processing multiple requests, it's recommended to create a fresh agent instance for each request to avoid HTTP client connection issues.

### Verse Range Commentary

The CommentaryAgent automatically detects and processes verse ranges. Simply provide a range reference:

```python
try:
    # Create a request for a verse range
    request = CommentaryRequest()
    request.verse_reference = "Genesis 1:1-3"  # Verse range notation
    request.commentary_type = "complete"
    request.user_preferences = {"denomination": "non-denominational"}

    # Execute the request
    response = await commentary_agent.execute(request)

    # Access the response
    if response.success:
        print(f"Number of verses: {len(response.verses)}")
        
        # Access the integrated commentary
        print(f"Historical Context: {response.historical_context}")
        print(f"Theological Significance: {response.theological_significance}")
        print(f"Commentary Summary: {response.commentary_summary}")
        
        # Access individual verse commentaries
        for commentary in response.individual_commentaries:
            print(f"Verse: {commentary['verse_reference']}")
            print(f"Individual Commentary: {commentary['commentary_summary']}")
finally:
    # Clean up resources
    if hasattr(commentary_agent, 'scripture_agent') and commentary_agent.scripture_agent:
        await commentary_agent.scripture_agent.disconnect()
```

### Multi-Verse Commentary

You can also provide multiple separate verses using comma notation:

```python
try:
    # Create a request for multiple separate verses
    request = CommentaryRequest()
    request.verse_reference = "John 3:16, Romans 8:28"  # Comma-separated references
    request.commentary_type = "complete"
    request.user_preferences = {"denomination": "non-denominational"}

    # Execute the request
    response = await commentary_agent.execute(request)

    # Access the response as above
finally:
    # Clean up resources
    if hasattr(commentary_agent, 'scripture_agent') and commentary_agent.scripture_agent:
        await commentary_agent.scripture_agent.disconnect()
```

For improved stability when processing multiple verses or making multiple requests, create a fresh agent instance for each request:

```python
# Example: Using multiple agent instances for better reliability
# First request
agent1 = CommentaryAgent(config=config)
try:
    response1 = await agent1.execute(request1)
finally:
    if hasattr(agent1, 'scripture_agent') and agent1.scripture_agent:
        await agent1.scripture_agent.disconnect()

# Second request with a fresh instance
agent2 = CommentaryAgent(config=config)
try:
    response2 = await agent2.execute(request2)
finally:
    if hasattr(agent2, 'scripture_agent') and agent2.scripture_agent:
        await agent2.scripture_agent.disconnect()
```

Multi-verse commentary is particularly useful for:

1. Studying narrative passages that span multiple verses
2. Understanding theological concepts that develop across a series of verses
3. Comparing related verses for deeper insight
4. Analyzing the context and flow of biblical arguments

### Request Options

The `CommentaryRequest` object supports the following fields:

- `verse_id`: The ID of the verse in the format "book.chapter.verse" (e.g., "john.3.16")
- `verse_text`: The actual text of the verse
- `verse_reference`: The human-readable reference (e.g., "John 3:16")
- `commentary_type`: Type of commentary to generate:
  - `"complete"` - Full commentary with all components (default)
  - `"historical"` - Focus on historical context only
  - `"theological"` - Focus on theological significance only
  - `"practical"` - Focus on practical applications only
- `user_preferences`: Dictionary with user preferences:
  - `"denomination"` - User's denominational preference (e.g., "catholic", "evangelical", "orthodox")

You only need to provide one of `verse_id`, `verse_text`, or `verse_reference`. The agent will attempt to fetch any missing information if possible.

## Implementation Details

### Verse Identification

The agent can identify verses in three ways:
1. By verse ID (e.g., "john.3.16")
2. By verse reference (e.g., "John 3:16")
3. By providing the actual verse text

If only a reference or ID is provided, the agent will attempt to fetch the full verse text through the Bible API.

### Commentary Types

The agent supports four types of commentary:

1. **Complete Commentary** (default)
   - Includes all components: historical context, theological significance, cross-references, practical application, and an overall summary

2. **Historical Commentary**
   - Focuses on the historical background, cultural setting, and original audience of the verse
   - Includes information about authorship, historical events, and archaeological findings

3. **Theological Commentary**
   - Focuses on the theological meaning and doctrinal significance
   - Explains how different Christian traditions have understood the verse

4. **Practical Commentary**
   - Focuses on practical applications and life lessons
   - Provides guidance on how to apply the verse in contemporary contexts

### LLM Integration

The agent uses Llama 4 Scout (17B) via Groq to generate responses. It leverages:

- Function calling for structured output generation
- System prompts specialized for different commentary types
- Low temperature setting (0.2) to ensure factual accuracy
- Multiple LLM calls for processing individual verses and then integrating them in multi-verse scenarios

## Dependencies

- `groq`: For LLM API access
- `httpx`: For asynchronous API calls
- `re`: For parsing verse references
- `json`: For processing LLM responses
- `dotenv`: For loading environment variables

## Testing

Run the unit tests with pytest:

```bash
pytest -xvs commentaryAgent/test_commentary_agent.py
```

## Improved Verse Range Handling

The CommentaryAgent now features enhanced verse range handling capabilities:

1. **Complete Range Coverage**: All verses in a range are properly retrieved and included in the commentary
2. **No Text Availability Issues**: Resolves the "[Text not available]" errors that previously occurred with verse ranges
3. **Proper Database Connection**: Ensures database connections are properly established and maintained when needed

### How the verse range handling works:

1. The agent parses the verse reference to identify range notation (e.g., "James 1:5-8")
2. It uses the ScriptureSearchAgent to retrieve all verses in the specified range
3. The agent generates both individual verse commentaries and an integrated commentary for the entire range
4. Resource cleanup ensures proper database connection handling

## Example Usage

See `example_usage.py` for a complete example of using the CommentaryAgent. This example demonstrates:

1. Single verse commentary generation
2. Multi-verse commentary with verse ranges (e.g., "Genesis 1:1-3")
3. Multi-verse commentary with comma-separated references (e.g., "John 3:16, Romans 8:28")
4. Creating fresh agent instances and proper resource cleanup for each request

## Integration with Orchestrator

The CommentaryAgent is designed to be integrated with the application's Orchestrator. When used through the Orchestrator, it receives requests as part of a larger workflow and returns results that can be combined with outputs from other agents.

## Best Practices

1. **Create Fresh Agent Instances**: For multiple requests or batches of requests, create a new CommentaryAgent instance for each request to prevent HTTP client connection issues
   
2. **Error Handling**: Always check the `success` field of the response and handle potential errors gracefully
   
3. **Verse Reference Formats**: The agent supports multiple verse reference formats:
   - Single verse: "John 3:16"
   - Verse range: "Genesis 1:1-3"
   - Multiple verses: "John 3:16, Romans 8:28"
   - Chapter reference: "Psalm 23" (defaults to returning first verse)

4. **Commentary Types**: Choose the appropriate commentary type for your use case to get focused results:
   - "complete": All analysis components
   - "historical": Focus on historical context
   - "theological": Focus on theological meaning
   - "practical": Focus on practical applications
