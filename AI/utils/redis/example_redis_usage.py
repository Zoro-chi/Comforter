"""
Example usage of Redis utils for the Comforter AI service.

This file demonstrates how to use the Redis utility functions
for conversation management, caching, and rate limiting in the
Comforter AI service.
"""

import asyncio
import logging
import uuid
import json
from datetime import datetime

import sys
import os

# Add project root directory to import path
# This ensures imports work regardless of where the script is run from
sys.path.append(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
)

# Now we can import from the utils.redis package
from utils.redis import (
    RedisConnection,
    ConversationManager,
    ChatMessage,
    CacheManager,
    RateLimiter,
)

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("example")


async def example_conversation_management():
    """Example of conversation management."""
    logger.info("Running conversation management example")

    # Check if Redis is available
    redis_conn = RedisConnection()
    if not redis_conn.is_connected():
        logger.error("Redis is not connected! Please make sure Redis is running.")
        return

    # Create a conversation manager
    manager = ConversationManager(expiry_seconds=3600)  # 1 hour expiry

    # Generate a conversation ID (would usually come from user session)
    conversation_id = f"example-{uuid.uuid4()}"
    logger.info(f"Created conversation with ID: {conversation_id}")

    # Create some sample messages
    messages = [
        ChatMessage(role="user", content="Hello! Can you help me understand John 3:16?")
    ]

    # Save the conversation
    success = manager.save_conversation(conversation_id, messages)
    logger.info(f"Saved initial conversation: {success}")

    # Add a response message
    response = ChatMessage(
        role="assistant",
        content='John 3:16 is one of the most well-known verses in the Bible. It states: "For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life."',
    )
    success = manager.add_message(conversation_id, response)
    logger.info(f"Added assistant response: {success}")

    # Retrieve the conversation
    conversation = manager.get_conversation(conversation_id)
    logger.info(f"Retrieved conversation with {len(conversation)} messages")

    # Display the conversation
    logger.info("Conversation:")
    for msg in conversation:
        logger.info(f"[{msg.role}]: {msg.content}")

    # Clean up after example
    success = manager.delete_conversation(conversation_id)
    logger.info(f"Deleted conversation: {success}")


async def example_caching():
    """Example of caching data."""
    logger.info("Running caching example")

    # Check if Redis is available
    redis_conn = RedisConnection()
    if not redis_conn.is_connected():
        logger.error("Redis is not connected! Please make sure Redis is running.")
        return

    # Create cache managers for different data types
    scripture_cache = CacheManager("scripture", default_ttl=3600)  # 1 hour cache
    search_cache = CacheManager("search", default_ttl=600)  # 10 minutes cache

    # Cache a commonly accessed scripture
    scripture_data = {
        "reference": "John 3:16",
        "text": "For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life.",
        "translation": "ESV",
    }
    success = scripture_cache.set("john-3-16-esv", scripture_data)
    logger.info(f"Cached scripture: {success}")

    # Cache search results
    search_results = [
        {"reference": "John 3:16", "score": 0.95},
        {"reference": "Romans 5:8", "score": 0.87},
        {"reference": "1 John 4:9-10", "score": 0.82},
    ]
    success = search_cache.set("love-search", search_results)
    logger.info(f"Cached search results: {success}")

    # Retrieve from cache
    cached_scripture = scripture_cache.get("john-3-16-esv")
    logger.info(f"Retrieved cached scripture: {cached_scripture is not None}")

    if cached_scripture:
        logger.info(
            f"Scripture: {cached_scripture['reference']} - {cached_scripture['text']}"
        )

    cached_search = search_cache.get("love-search")
    logger.info(f"Retrieved cached search results: {cached_search is not None}")

    if cached_search:
        logger.info(f"Search results: {len(cached_search)} matches")
        for result in cached_search:
            logger.info(f"- {result['reference']} (score: {result['score']})")

    # Clear specific cache entry
    success = search_cache.delete("love-search")
    logger.info(f"Deleted search cache: {success}")

    # Clear entire namespace
    success = scripture_cache.invalidate_namespace()
    logger.info(f"Invalidated scripture cache namespace: {success}")


async def example_rate_limiting():
    """Example of rate limiting."""
    logger.info("Running rate limiting example")

    # Check if Redis is available
    redis_conn = RedisConnection()
    if not redis_conn.is_connected():
        logger.error("Redis is not connected! Please make sure Redis is running.")
        return

    # Create rate limiters for different services using env var configuration
    # Values will be read from RATE_LIMIT_* environment variables
    llm_limiter = RateLimiter(
        "llm"
    )  # Uses RATE_LIMIT_LLM_MAX_CALLS and RATE_LIMIT_LLM_PERIOD

    # External Bible API
    bible_api_limiter = RateLimiter("bible-api")  # Uses RATE_LIMIT_BIBLE_API_* env vars

    # User actions
    user_limiter = RateLimiter(
        "user-actions"
    )  # Uses RATE_LIMIT_USER_ACTIONS_* env vars

    # Example user
    user_id = "user-12345"

    # Reset any existing rate limit data for clean testing
    redis_conn.client.delete(f"ratelimit:llm:{user_id}")
    redis_conn.client.delete(f"ratelimit:bible-api:{user_id}")  # Simulate API calls
    logger.info(
        f"Testing LLM rate limiting ({llm_limiter.max_calls} per {llm_limiter.period} seconds):"
    )
    for i in range(llm_limiter.max_calls + 5):  # Try 5 more than the limit
        allowed = llm_limiter.check_rate_limit(user_id)
        logger.info(f"LLM API call {i+1}: {'Allowed' if allowed else 'Rate limited'}")

    # Reset for a clean test of the Bible API
    redis_conn.client.delete(f"ratelimit:bible-api:{user_id}")

    logger.info(
        f"\nTesting Bible API rate limiting ({bible_api_limiter.max_calls} per {bible_api_limiter.period} seconds):"
    )
    for i in range(bible_api_limiter.max_calls + 5):  # Try 5 more than the limit
        allowed = bible_api_limiter.check_rate_limit(user_id)
        logger.info(f"Bible API call {i+1}: {'Allowed' if allowed else 'Rate limited'}")


async def run_examples():
    """Run all examples."""
    # Space examples with headers
    await example_conversation_management()
    print("\n" + "-" * 60 + "\n")
    await example_caching()
    print("\n" + "-" * 60 + "\n")
    await example_rate_limiting()


if __name__ == "__main__":
    # Run the examples
    asyncio.run(run_examples())
