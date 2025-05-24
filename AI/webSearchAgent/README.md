# WebSearchAgent

WebSearchAgent is a service that provides web search functionality using DuckDuckGo for the Comforter application. This agent allows the ChatbotAgent and other components to retrieve up-to-date information from the web without requiring API keys.

## Features

- Search the web using DuckDuckGo
- No API keys required
- Support for rate limiting and caching
- Configurable search parameters
- Safe search filtering

## Requirements

- Python 3.8+
- duckduckgo-search library
- Redis (for caching and rate limiting)

## Installation

The WebSearchAgent is automatically installed as part of the Comforter application. To use it, ensure that `duckduckgo-search` is installed:

```bash
pip install duckduckgo-search
```

Or update the project dependencies:

```bash
pip install -r requirements.txt
```

## Configuration

The WebSearchAgent can be configured with the following environment variables:

- `CACHE_TTL`: Cache time-to-live in seconds (default: 3600 [1 hour])
- `RATE_LIMIT`: Maximum number of searches per minute (default: 5)
- `MAX_RESULTS`: Maximum number of search results to return (default: 10)
- `SAFE_SEARCH`: Safe search filtering (default: "moderate", options: "on", "moderate", "off")
- `SEARCH_REGION`: DuckDuckGo region code (default: "wt-wt" [worldwide])

## Usage

The WebSearchAgent is typically used as a tool by the ChatbotAgent, but it can also be used directly:

```python
import asyncio
from webSearchAgent import WebSearchAgent, WebSearchRequest

async def main():
    # Initialize agent
    agent = WebSearchAgent()
    
    # Create a search request
    request = WebSearchRequest(
        query="Bible verses about love",
        num_results=5,
        safe_search=True
    )
    
    # Execute search
    response = await agent.execute(request)
    
    # Print results
    if response.success:
        print(f"Found {len(response.results)} results:")
        for i, result in enumerate(response.results, 1):
            print(f"[{i}] {result.title}")
            print(f"    URL: {result.url}")
            print(f"    {result.snippet}")
            print()
    else:
        print(f"Search failed: {response.error}")

if __name__ == "__main__":
    asyncio.run(main())
```

## Integration with ChatbotAgent

The WebSearchAgent is automatically registered as a tool in the ChatbotAgent. When a user asks for current information, the ChatbotAgent can use the WebSearchAgent to retrieve up-to-date data from the web.

## Dependencies

The duckduckgo-search package has its own dependencies that will be automatically installed:
- click
- primp
- lxml
