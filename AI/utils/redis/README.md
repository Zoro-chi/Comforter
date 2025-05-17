# Redis Utilities for Comforter AI Service

This module provides utility functions for managing Redis connections, conversation memory, caching, and rate limiting in the Comforter AI service.

## Features

- **Connection Management**: Singleton Redis connection
- **Conversation Memory**: Store and retrieve conversation history
- **Caching**: Namespace-based caching with TTL
- **Rate Limiting**: Time-based rate limiting for APIs and services

## Usage

### Conversation Management

Use the `ConversationManager` to store and retrieve chat conversations:

```python
from utils.redis_utils import ConversationManager, ChatMessage

# Initialize the manager
manager = ConversationManager(expiry_seconds=86400)  # 24 hour expiry

# Create some messages
messages = [
    ChatMessage(role="user", content="Hello, can you help me understand James 1:2-4?"),
    ChatMessage(role="assistant", content="James 1:2-4 talks about perseverance...")
]

# Save conversation
conversation_id = "user123-session456"
manager.save_conversation(conversation_id, messages)

# Later, retrieve the conversation
saved_messages = manager.get_conversation(conversation_id)

# Add a new message
new_message = ChatMessage(role="user", content="Can you elaborate more?")
manager.add_message(conversation_id, new_message)
```

### Caching

Use the `CacheManager` for different types of cached data:

```python
from utils.redis_utils import CacheManager

# Create cache managers for different data types
scripture_cache = CacheManager("scripture", default_ttl=3600)  # 1 hour cache
search_cache = CacheManager("search", default_ttl=600)  # 10 minutes cache

# Cache data
scripture_cache.set("john-3-16", {"reference": "John 3:16", "text": "For God so loved..."})
search_cache.set("peace-verses", [{"reference": "John 14:27"}, {"reference": "Phil 4:7"}])

# Get cached data
cached_verse = scripture_cache.get("john-3-16")

# Clear specific or all cache
scripture_cache.delete("john-3-16")  # Delete specific key
scripture_cache.invalidate_namespace()  # Clear all scripture cache
```

### Rate Limiting

Use the `RateLimiter` to control access rates. Rate limits are configured via environment variables:

```python
from utils.redis_utils import RateLimiter

# Create rate limiters for different services
# Values are read from environment variables:
# - RATE_LIMIT_LLM_MAX_CALLS and RATE_LIMIT_LLM_PERIOD
# - RATE_LIMIT_BIBLE_API_MAX_CALLS and RATE_LIMIT_BIBLE_API_PERIOD
llm_limiter = RateLimiter("llm")  
bible_api_limiter = RateLimiter("bible-api")

# You can also override environment settings when needed
custom_limiter = RateLimiter("custom", max_calls=30, period=120)  # 30 calls per 2 minutes

# Check rate limit before making a call
user_id = "user-12345"
if llm_limiter.check_rate_limit(user_id):
    # Make the LLM API call
    ...
else:
    # Handle rate limit exceeded
    ...
```

The following rate limit environment variables are available:
- `RATE_LIMIT_LLM_MAX_CALLS`: Maximum number of LLM API calls allowed per period (default: 10)
- `RATE_LIMIT_LLM_PERIOD`: Time period in seconds for LLM API rate limiting (default: 60)
- `RATE_LIMIT_BIBLE_API_MAX_CALLS`: Maximum number of Bible API calls allowed per period (default: 5)
- `RATE_LIMIT_BIBLE_API_PERIOD`: Time period in seconds for Bible API rate limiting (default: 60)
- `RATE_LIMIT_USER_ACTIONS_MAX_CALLS`: Maximum number of user actions allowed per period (default: 20)
- `RATE_LIMIT_USER_ACTIONS_PERIOD`: Time period in seconds for user actions rate limiting (default: 60)

## Integration with Agents

The Redis utilities are designed to integrate with the agent system:

```python
from utils.redis_utils import ConversationManager, ChatMessage, CacheManager

class ChatbotAgent(BaseAgent):
    def __init__(self, config=None):
        super().__init__(name="ChatbotAgent", config=config)
        self.conversation_manager = ConversationManager()
        self.verse_cache = CacheManager("verses")
        
    async def process(self, request):
        # Get conversation history if available
        conversation = self.conversation_manager.get_conversation(request.conversation_id)
        
        # Process the request...
        
        # Save updated conversation
        self.conversation_manager.save_conversation(request.conversation_id, conversation)
```

## Examples

See `example_redis_usage.py` for complete working examples.
