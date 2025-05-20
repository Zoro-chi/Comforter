"""
Redis utility functions for the Comforter AI service.

This module provides helper functions for managing Redis connections,
conversation memory, and caching in the Comforter AI service.
"""

import os
import json
import logging
from typing import Dict, List, Any, Optional, Union, TypeVar, Generic
from datetime import datetime, timedelta
import redis
from pydantic import BaseModel

# Import custom JSON utils
from ..json_utils import dump_json, load_json

# Configure logging
logger = logging.getLogger("utils.redis")

# Type variable for generic typing
T = TypeVar("T")


class RedisConnection:
    """Singleton class for managing Redis connections."""

    _instance = None
    _client = None


__all__ = [
    "RedisConnection",
    "ChatMessage",
    "ConversationManager",
    "CacheManager",
    "RateLimiter",
    "redis_conn",
]

import logging
import warnings

# Configure logging
logger = logging.getLogger("utils.redis")

# Warn about deprecated usage
warnings.warn(
    "The redis_utils module is deprecated. Import from 'utils.redis' instead.",
    DeprecationWarning,
    stacklevel=2,
)


class RedisConnection:
    """Singleton class for managing Redis connections."""

    _instance = None
    _client = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(RedisConnection, cls).__new__(cls)
            cls._instance._initialize()
        return cls._instance

    def _initialize(self):
        """Initialize Redis connection from environment variables."""
        try:
            redis_url = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
            self._client = redis.from_url(redis_url, decode_responses=True)
            # Test connection
            self._client.ping()
            logger.info(f"Connected to Redis at {redis_url}")
        except redis.ConnectionError as e:
            logger.error(f"Failed to connect to Redis: {str(e)}")
            self._client = None
        except Exception as e:
            logger.error(f"Redis initialization error: {str(e)}")
            self._client = None

    @property
    def client(self) -> Optional[redis.Redis]:
        """Get the Redis client instance."""
        if not self._client:
            # Try to reconnect if client is not available
            self._initialize()
        return self._client

    def is_connected(self) -> bool:
        """Check if Redis is connected."""
        if not self._client:
            return False
        try:
            self._client.ping()
            return True
        except:
            return False


# Global instance
redis_conn = RedisConnection()


class ChatMessage(BaseModel):
    """Model representing a chat message."""

    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime = None

    def __init__(self, **data):
        if "timestamp" not in data or data["timestamp"] is None:
            data["timestamp"] = datetime.now()
        super().__init__(**data)

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for serialization."""
        return {
            "role": self.role,
            "content": self.content,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "ChatMessage":
        """Create from dictionary after deserialization."""
        if isinstance(data.get("timestamp"), str):
            data["timestamp"] = datetime.fromisoformat(data["timestamp"])
        return cls(**data)


class ConversationManager:
    """Manager for conversation memory in Redis."""

    def __init__(self, expiry_seconds: int = 86400):  # Default expiry: 24 hours
        """Initialize with expiry time in seconds."""
        self.expiry_seconds = expiry_seconds
        self.redis = redis_conn.client

    def save_conversation(
        self, conversation_id: str, messages: List[ChatMessage]
    ) -> bool:
        """
        Save a conversation to Redis.

        Args:
            conversation_id: Unique identifier for the conversation
            messages: List of ChatMessage objects

        Returns:
            bool: True if saved successfully, False otherwise
        """
        if not self.redis or not conversation_id:
            return False

        try:
            # Convert messages to serializable format
            serialized_messages = [msg.to_dict() for msg in messages]

            # Set with expiration
            key = f"conversation:{conversation_id}"
            self.redis.setex(key, self.expiry_seconds, json.dumps(serialized_messages))
            return True
        except Exception as e:
            logger.error(f"Error saving conversation {conversation_id}: {str(e)}")
            return False

    def get_conversation(self, conversation_id: str) -> List[ChatMessage]:
        """
        Retrieve a conversation from Redis.

        Args:
            conversation_id: Unique identifier for the conversation

        Returns:
            List[ChatMessage]: The conversation messages or empty list if not found
        """
        if not self.redis or not conversation_id:
            return []

        try:
            key = f"conversation:{conversation_id}"
            data = self.redis.get(key)

            if not data:
                return []

            # Reset expiry when accessed
            self.redis.expire(key, self.expiry_seconds)

            # Parse and convert back to ChatMessage objects
            messages_data = json.loads(data)
            return [ChatMessage.from_dict(msg) for msg in messages_data]
        except Exception as e:
            logger.error(f"Error retrieving conversation {conversation_id}: {str(e)}")
            return []

    def delete_conversation(self, conversation_id: str) -> bool:
        """
        Delete a conversation from Redis.

        Args:
            conversation_id: Unique identifier for the conversation

        Returns:
            bool: True if deleted successfully, False otherwise
        """
        if not self.redis or not conversation_id:
            return False

        try:
            key = f"conversation:{conversation_id}"
            return bool(self.redis.delete(key))
        except Exception as e:
            logger.error(f"Error deleting conversation {conversation_id}: {str(e)}")
            return False

    def add_message(self, conversation_id: str, message: ChatMessage) -> bool:
        """
        Add a new message to an existing conversation.

        Args:
            conversation_id: Unique identifier for the conversation
            message: The new ChatMessage to add

        Returns:
            bool: True if message added successfully, False otherwise
        """
        if not self.redis or not conversation_id:
            return False

        try:
            # Get existing conversation
            messages = self.get_conversation(conversation_id)

            # Add new message
            messages.append(message)

            # Save updated conversation
            return self.save_conversation(conversation_id, messages)
        except Exception as e:
            logger.error(
                f"Error adding message to conversation {conversation_id}: {str(e)}"
            )
            return False


class CacheManager:
    """Manager for caching data in Redis."""

    def __init__(self, namespace: str, default_ttl: int = 3600):
        """
        Initialize with namespace and default TTL.

        Args:
            namespace: Namespace prefix for cache keys
            default_ttl: Default time-to-live in seconds (default: 1 hour)
        """
        self.namespace = namespace
        self.default_ttl = default_ttl
        self.redis = redis_conn.client

    def _make_key(self, key: str) -> str:
        """Create a namespaced key."""
        return f"cache:{self.namespace}:{key}"

    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> bool:
        """
        Set a value in the cache.

        Args:
            key: Cache key
            value: Value to cache (will be JSON serialized)
            ttl: Time-to-live in seconds (uses default_ttl if None)

        Returns:
            bool: True if set successfully, False otherwise
        """
        if not self.redis:
            return False

        try:
            full_key = self._make_key(key)
            ttl = ttl if ttl is not None else self.default_ttl

            self.redis.setex(full_key, ttl, dump_json(value))
            return True
        except Exception as e:
            logger.error(f"Error setting cache for {key}: {str(e)}")
            return False

    def get(self, key: str) -> Optional[Any]:
        """
        Get a value from the cache.

        Args:
            key: Cache key

        Returns:
            Any: The cached value or None if not found
        """
        if not self.redis:
            return None

        try:
            full_key = self._make_key(key)
            data = self.redis.get(full_key)

            if data is None:
                return None

            return load_json(data)
        except Exception as e:
            logger.error(f"Error getting cache for {key}: {str(e)}")
            return None

    def delete(self, key: str) -> bool:
        """
        Delete a value from the cache.

        Args:
            key: Cache key

        Returns:
            bool: True if deleted successfully, False otherwise
        """
        if not self.redis:
            return False

        try:
            full_key = self._make_key(key)
            return bool(self.redis.delete(full_key))
        except Exception as e:
            logger.error(f"Error deleting cache for {key}: {str(e)}")
            return False

    def invalidate_namespace(self) -> bool:
        """
        Invalidate all keys in this namespace.

        Returns:
            bool: True if invalidated successfully, False otherwise
        """
        if not self.redis:
            return False

        try:
            pattern = f"cache:{self.namespace}:*"
            keys = self.redis.keys(pattern)

            if not keys:
                return True

            return bool(self.redis.delete(*keys))
        except Exception as e:
            logger.error(f"Error invalidating namespace {self.namespace}: {str(e)}")
            return False

    async def get_stats(self) -> Dict[str, Any]:
        """
        Get statistics about the cache for this namespace.

        Returns:
            Dict with cache statistics including key count and memory usage
        """
        if not self.redis:
            return {"error": "Redis not connected"}

        try:
            pattern = f"cache:{self.namespace}:*"
            keys = self.redis.keys(pattern)

            stats = {
                "namespace": self.namespace,
                "key_count": len(keys),
                "default_ttl": self.default_ttl,
            }

            # Add sample key if available
            if keys and len(keys) > 0:
                stats["sample_key"] = keys[0].split(":", 2)[2]  # Remove prefix

            return stats
        except Exception as e:
            logger.error(f"Error getting cache stats for {self.namespace}: {str(e)}")
            return {"error": str(e)}

    async def get_keys(self, pattern: str = "*", limit: int = 10) -> List[str]:
        """
        Get keys matching a pattern in this namespace.

        Args:
            pattern: Pattern to match (within the namespace)
            limit: Maximum number of keys to return

        Returns:
            List of matched keys (without namespace prefix)
        """
        if not self.redis:
            return []

        try:
            full_pattern = f"cache:{self.namespace}:{pattern}"
            keys = self.redis.keys(full_pattern)

            # Extract just the key part (remove namespace prefix)
            clean_keys = [k.split(":", 2)[2] for k in keys[:limit]]
            return clean_keys
        except Exception as e:
            logger.error(f"Error getting cache keys for {self.namespace}: {str(e)}")
            return []

    async def close(self):
        """Close Redis connections."""
        # Redis connections are handled by the singleton RedisConnection
        pass


class RateLimiter:
    """Rate limiter using Redis."""

    def __init__(self, namespace: str, max_calls: int = None, period: int = None):
        """
        Initialize rate limiter.

        Args:
            namespace: Namespace for rate limiting (e.g., 'api', 'llm')
            max_calls: Maximum number of calls allowed in the period. If None, will read from env var.
            period: Time period in seconds. If None, will read from env var.
        """
        self.namespace = namespace

        # Get max_calls and period from environment variables if not provided
        if max_calls is None:
            env_var_name = f"RATE_LIMIT_{namespace.upper()}_MAX_CALLS"
            max_calls = int(os.environ.get(env_var_name, 10))  # Default: 10 calls

        if period is None:
            env_var_name = f"RATE_LIMIT_{namespace.upper()}_PERIOD"
            period = int(os.environ.get(env_var_name, 60))  # Default: 60 seconds

        self.max_calls = max_calls
        self.period = period
        self.redis = redis_conn.client

    def _make_key(self, identifier: str) -> str:
        """Create a namespaced key for rate limiting."""
        return f"ratelimit:{self.namespace}:{identifier}"

    def check_rate_limit(self, identifier: str) -> bool:
        """
        Check if the rate limit is exceeded.

        Args:
            identifier: Unique identifier for the caller (e.g., user_id, api_key)

        Returns:
            bool: True if within rate limits, False if exceeded
        """
        if not self.redis:
            # If Redis is not available, allow the call
            return True

        try:
            key = self._make_key(identifier)

            # Simple approach using counter with expiry
            # 1. Check if key exists and get its value
            count = self.redis.get(key)

            # If key doesn't exist, create it with a count of 1 and set expiry
            if count is None:
                self.redis.setex(key, self.period, 1)
                return True

            # Convert count to integer and increment
            count = int(count)

            # Check if we've reached the limit
            if count >= self.max_calls:
                logger.debug(
                    f"Rate limit exceeded for {identifier}: {count}/{self.max_calls}"
                )
                return False

            # Increment the counter
            self.redis.incr(key)
            return True
        except Exception as e:
            logger.error(f"Error checking rate limit for {identifier}: {str(e)}")
            # If there's an error, allow the call
            return True

    async def close(self):
        """Close Redis connections."""
        # Redis connections are handled by the singleton RedisConnection
        pass

    async def close(self):
        """Close Redis connections."""
        # Redis connections are handled by the singleton RedisConnection
        pass
