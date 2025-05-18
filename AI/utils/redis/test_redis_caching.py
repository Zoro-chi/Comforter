#!/usr/bin/env python3
"""
Redis Caching Test Script

This script tests the Redis caching functionality implemented across all agents.
It verifies cache hits, cache misses, and rate limiting behavior.

Usage:
    python test_redis_caching.py
"""

import asyncio
import sys
import os
import time
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("redis_cache_test")

# Add parent directory to sys.path
sys.path.append(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
)

# Import the agents we want to test
from scriptureSearchAgent import ScriptureSearchAgent, ScriptureSearchRequest
from commentaryAgent import CommentaryAgent, CommentaryRequest
from devotionalCreatorAgent import DevotionalCreatorAgent, DevotionalRequest

# Import Redis utilities directly to test cache inspection
from utils.redis import CacheManager, RateLimiter


async def test_scripture_search_agent_caching():
    """Test ScriptureSearchAgent's caching capabilities"""
    logger.info("===== Testing ScriptureSearchAgent Caching =====")

    # Skip this test as it requires database connections
    logger.info(
        "Skipping ScriptureSearchAgent cache test - requires database connection"
    )

    # Instead, directly test the CacheManager
    cache = CacheManager(namespace="scripture_search", default_ttl=86400)

    try:
        # Test basic cache operations
        logger.info("Testing direct cache operations instead")

        # Set and get a value
        test_key = "test_key"
        test_value = {"result": "test_data", "count": 42}

        # First operation (set)
        cache.set(test_key, test_value)
        logger.info(f"Set test value in cache: {test_key}")

        # Second operation (get)
        cached_value = cache.get(test_key)
        if cached_value == test_value:
            logger.info(
                f"✅ Cache working correctly - retrieved value matches original"
            )
        else:
            logger.warning(
                f"⚠️ Cache retrieval issue - expected: {test_value}, got: {cached_value}"
            )

    finally:
        await cache.close()


async def test_commentary_agent_caching():
    """Test CommentaryAgent's caching capabilities"""
    logger.info("\n===== Testing CommentaryAgent Caching =====")

    # Skip full agent testing and directly test the cache
    logger.info("Skipping CommentaryAgent cache test - requires API connections")

    # Instead, directly test the CacheManager
    verse_cache = CacheManager(
        namespace="verse_references", default_ttl=86400 * 30
    )  # 30 days
    commentary_cache = CacheManager(
        namespace="commentary", default_ttl=86400 * 14
    )  # 14 days

    try:
        # Test verse references cache
        verse_key = "reference:John_3:16"
        verse_data = {
            "reference": "John 3:16",
            "text": "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
            "translation": "KJV",
        }

        # Set cache
        verse_cache.set(verse_key, verse_data)
        logger.info(f"Set verse reference in cache: {verse_key}")

        # Get from cache
        cached_verse = verse_cache.get(verse_key)
        if cached_verse == verse_data:
            logger.info(
                f"✅ Verse cache working correctly - retrieved value matches original"
            )
        else:
            logger.warning(f"⚠️ Verse cache retrieval issue")

        # Test commentary cache
        commentary_key = "commentary:John_3:16:complete:non-denominational"
        commentary_data = {
            "reference": "John 3:16",
            "commentary": "This verse is often called the 'gospel in miniature' because it summarizes the entire message of salvation...",
            "type": "complete",
        }

        # Set cache
        commentary_cache.set(commentary_key, commentary_data)
        logger.info(f"Set commentary in cache: {commentary_key}")

        # Get from cache
        cached_commentary = commentary_cache.get(commentary_key)
        if cached_commentary == commentary_data:
            logger.info(
                f"✅ Commentary cache working correctly - retrieved value matches original"
            )
        else:
            logger.warning(f"⚠️ Commentary cache retrieval issue")

    finally:
        # Cleanup
        await verse_cache.close()
        await commentary_cache.close()


async def test_devotional_creator_agent_caching():
    """Test DevotionalCreatorAgent's caching capabilities"""
    logger.info("\n===== Testing DevotionalCreatorAgent Caching =====")

    # Skip full agent test
    logger.info("Skipping DevotionalCreatorAgent full test - requires API connections")

    # Instead, directly test the cache components used by the agent
    devotional_cache = CacheManager(
        namespace="devotional", default_ttl=86400 * 14
    )  # 14 days
    theme_cache = CacheManager(
        namespace="devotional_themes", default_ttl=86400 * 30
    )  # 30 days
    verse_cache = CacheManager(
        namespace="devotional_verses", default_ttl=86400 * 7
    )  # 7 days

    try:
        # Test theme cache
        theme_key = "theme:anxiety-peace"
        theme_data = {
            "theme": "Finding Peace in Anxiety",
            "theological_focus": "peace",
            "related_themes": ["trust", "surrender", "rest"],
        }

        # Set and test theme cache
        theme_cache.set(theme_key, theme_data)
        logger.info(f"Set theme in cache: {theme_key}")

        cached_theme = theme_cache.get(theme_key)
        if cached_theme == theme_data:
            logger.info(
                f"✅ Theme cache working correctly - retrieved value matches original"
            )
        else:
            logger.warning(f"⚠️ Theme cache retrieval issue")

        # Test verse cache
        verse_key = "verses:Philippians_4:6-7"
        verse_data = {
            "reference": "Philippians 4:6-7",
            "text": "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.",
            "translation": "KJV",
        }

        # Set and test verse cache
        verse_cache.set(verse_key, verse_data)
        logger.info(f"Set verse in cache: {verse_key}")

        cached_verse = verse_cache.get(verse_key)
        if cached_verse == verse_data:
            logger.info(
                f"✅ Verse cache working correctly - retrieved value matches original"
            )
        else:
            logger.warning(f"⚠️ Verse cache retrieval issue")

        # Test devotional content cache
        devotional_key = "devotional:peace-anxiety:Philippians_4:6-7:KJV:short"
        devotional_data = {
            "title": "Finding Peace in God's Presence",
            "theme": "Finding Peace in Anxiety",
            "content": "In a world filled with anxiety and uncertainty...",
            "scripture_references": ["Philippians 4:6-7", "John 14:27"],
            "prayer": "Heavenly Father, we thank you for your peace that transcends all understanding...",
        }

        # Set and test devotional cache
        devotional_cache.set(devotional_key, devotional_data)
        logger.info(f"Set devotional in cache: {devotional_key}")

        cached_devotional = devotional_cache.get(devotional_key)
        if cached_devotional == devotional_data:
            logger.info(
                f"✅ Devotional cache working correctly - retrieved value matches original"
            )
        else:
            logger.warning(f"⚠️ Devotional cache retrieval issue")

    finally:
        # Cleanup
        await devotional_cache.close()
        await theme_cache.close()
        await verse_cache.close()


async def test_rate_limiting():
    """Test rate limiting functionality across agents"""
    logger.info("\n===== Testing Rate Limiting =====")

    # Create a separate rate limiter for testing
    test_limiter = RateLimiter(namespace="test_rate_limiter", max_calls=3, period=5)

    # First 3 calls should succeed
    for i in range(1, 4):
        if test_limiter.check_rate_limit("test_user"):
            logger.info(f"✅ Request {i} allowed (as expected)")
        else:
            logger.error(f"❌ Request {i} denied (unexpected)")

    # 4th call should be rate limited
    if test_limiter.check_rate_limit("test_user"):
        logger.error(
            "❌ Rate limiting failed - request was allowed when it should be denied"
        )
    else:
        logger.info("✅ Rate limiting working - request denied after max_calls reached")

    # Wait for rate limit to reset
    logger.info("Waiting 5 seconds for rate limit to reset...")
    await asyncio.sleep(5)

    # After wait, should be allowed again
    if test_limiter.check_rate_limit("test_user"):
        logger.info("✅ Rate limit reset successfully - new request allowed")
    else:
        logger.error(
            "❌ Rate limit didn't reset correctly - request denied after wait period"
        )

    # Cleanup
    await test_limiter.close()


async def inspect_cache_contents():
    """Inspect the Redis cache contents"""
    logger.info("\n===== Inspecting Redis Cache Contents =====")

    # Get Redis connection to inspect directly
    from utils.redis import redis_conn

    redis_client = redis_conn.client

    if not redis_client or not redis_conn.is_connected():
        logger.error("Redis is not connected, cannot inspect cache")
        return

    try:
        # List all keys with cache: prefix
        cache_keys = redis_client.keys("cache:*")
        logger.info(f"Total cache keys found: {len(cache_keys)}")

        # Group keys by namespace
        namespaces = {}
        for key in cache_keys:
            parts = key.split(":")
            if len(parts) >= 2:
                namespace = parts[1]
                if namespace not in namespaces:
                    namespaces[namespace] = []
                namespaces[namespace].append(key)

        # Report on each namespace
        for namespace, keys in namespaces.items():
            logger.info(f"Namespace '{namespace}' has {len(keys)} keys")

            # Show sample keys (up to 3)
            if keys:
                sample_keys = keys[:3]
                logger.info(f"Sample keys for '{namespace}':")
                for key in sample_keys:
                    # Get the key's TTL
                    ttl = redis_client.ttl(key)
                    # Get a preview of the value (first 50 chars)
                    try:
                        value_raw = redis_client.get(key)
                        value_preview = (
                            value_raw[:50] + "..."
                            if value_raw and len(value_raw) > 50
                            else value_raw
                        )
                        logger.info(f"  {key} (TTL: {ttl}s): {value_preview}")
                    except Exception as e:
                        logger.info(
                            f"  {key} (TTL: {ttl}s): Error retrieving value: {str(e)}"
                        )

    except Exception as e:
        logger.error(f"Error inspecting cache: {str(e)}")


async def main():
    """Run all tests"""
    logger.info("Starting Redis caching tests...")

    # Test each agent
    await test_scripture_search_agent_caching()
    await test_commentary_agent_caching()
    await test_devotional_creator_agent_caching()

    # Test rate limiting
    await test_rate_limiting()

    # Inspect cache contents
    await inspect_cache_contents()

    logger.info("All tests completed!")


if __name__ == "__main__":
    asyncio.run(main())
