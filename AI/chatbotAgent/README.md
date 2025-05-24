# ChatbotAgent

The ChatbotAgent is a powerful conversational agent that integrates multiple specialized agents as tools, providing a unified interface for natural language interactions.

## Overview

ChatbotAgent acts as an orchestrator that:

1. Processes natural language requests from users
2. Determines which specialized agent (tool) should handle specific parts of the request
3. Executes the appropriate tools and collects their responses
4. Formulates a coherent, helpful response combining all the gathered information

## Features

- **Multi-agent orchestration**: Uses multiple specialized agents as tools
- **Conversation history management**: Maintains context throughout a conversation
- **LLM integration**: Works with multiple LLM providers (OpenAI, Groq)
- **Web search capability**: Accesses up-to-date information from the web
- **Dynamic tool registration**: Easily add new tools/agents at runtime
- **Tool execution**: Handles tool calls and responses seamlessly

## Available Tools

The ChatbotAgent comes with several pre-registered tools:

1. **scripture_search**: Search the Bible for relevant verses
2. **generate_prayer**: Create prayers based on user requests
3. **user_profile**: Access or update user profile information
4. **web_search**: Search the web for current information

## Requirements

- Python 3.8+
- Redis (for caching and rate limiting)
- API keys for LLM providers (OpenAI or Groq)
- API keys for search providers (when using web search)

## Configuration

The ChatbotAgent can be configured with the following options:

- `model`: LLM model to use (default: "llama-3-70b-8192")
- `temperature`: Controls randomness in responses (default: 0.7)
- `cache_ttl`: Time-to-live for cached responses in seconds (default: 3600)
- `rate_limit`: Number of requests allowed per minute (default: 10)
- `max_tokens`: Maximum number of tokens in LLM responses (default: 4096)
- `debug_mode`: Enable verbose logging (default: false)

## Environment Variables

The agent will use the following environment variables if set:

- `OPENAI_API_KEY`: API key for OpenAI
- `GROQ_API_KEY`: API key for Groq
- `REDIS_URL`: Connection URL for Redis (default: "redis://localhost:6379/0")
- `CHATBOT_MODEL`: Default model to use
- `CHATBOT_TEMPERATURE`: Default temperature setting
- `CACHE_TTL`: Default cache TTL in seconds
- `RATE_LIMIT`: Default rate limit (requests per minute)
- `MAX_TOKENS`: Default maximum tokens in responses
- `DEBUG_MODE`: Set to "true" to enable debug mode
- `SERP_API_KEY`: API key for SerpAPI web search
- `BING_SEARCH_KEY`: API key for Bing web search

## Usage Example

```python
import asyncio
from chatbotAgent.chatbot_agent import ChatbotAgent, ChatbotRequest

async def main():
    # Initialize the agent
    agent = ChatbotAgent()
    
    # Create a simple request
    request = ChatbotRequest(
        message="Can you generate a prayer for healing and provide some Bible verses about healing?"
    )
    
    # Process the request
    response = await agent.execute(request)
    
    # Print the response
    print(response.message)
    
    # Clean up resources
    await agent.cleanup()

if __name__ == "__main__":
    asyncio.run(main())
```

## Advanced Usage Example with Web Search

```python
import asyncio
from chatbotAgent.chatbot_agent import ChatbotAgent, ChatbotRequest, Message

async def main():
    # Initialize the agent
    agent = ChatbotAgent()
    
    # Create a conversation with history
    conversation_history = [
        Message(role="user", content="What is the Bible's perspective on faith?"),
        Message(role="assistant", content="Faith is described in Hebrews 11:1 as 'the assurance of things hoped for, the conviction of things not seen.'"),
    ]
    
    # Create a request with conversation history
    request = ChatbotRequest(
        message="How does that compare with current psychological research on faith?",
        conversation_history=conversation_history,
        user_preferences={"include_references": True}
    )
    
    # Process the request
    response = await agent.execute(request)
    
    # Print the response
    print(response.message)
    
    # Print tools used
    if response.tools_used:
        print("\nTools used in this response:")
        for tool in response.tools_used:
            print(f" - {tool['tool']}: {tool['arguments']}")
    
    # Clean up resources
    await agent.cleanup()

if __name__ == "__main__":
    asyncio.run(main())
```

## Integration with New Tools

To integrate a new specialized agent as a tool:

1. Implement the agent following the BaseAgent pattern
2. Register the tool with the ChatbotAgent:

```python
agent.register_tool(
    name="my_new_tool",
    description="Description of what this tool does",
    agent_class="path.to.your.AgentClass",
    required_params=["param1", "param2"],
    optional_params=["optional_param"]
)
```

3. Update the `_create_agent_request` and `_format_tool_response` methods in ChatbotAgent to handle your new tool
