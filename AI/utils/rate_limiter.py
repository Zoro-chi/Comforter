"""
Rate Limiting Utilities for AI API

Implements Redis-based rate limiting to prevent API abuse and ensure
fair usage across users for AI-powered endpoints.
"""

import asyncio
import logging
from typing import Optional, Dict, Any, Tuple
from datetime import datetime, timedelta
import redis.asyncio as redis
from fastapi import HTTPException, Request
import json
import os

logger = logging.getLogger("comforter.rate_limiter")


class RateLimiter:
    """Redis-based rate limiter for API endpoints."""

    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.redis_url = redis_url
        self.redis_client: Optional[redis.Redis] = None

        # Rate limit configurations for different endpoint types
        self.rate_limits = {
            "chat": {"requests": 20, "window": 60},  # 20 requests per minute
            "scripture_search": {
                "requests": 30,
                "window": 60,
            },  # 30 requests per minute
            "devotional": {"requests": 5, "window": 3600},  # 5 requests per hour
            "prayer": {"requests": 10, "window": 3600},  # 10 requests per hour
            "commentary": {"requests": 10, "window": 3600},  # 10 requests per hour
            "study_guide": {"requests": 3, "window": 3600},  # 3 requests per hour
            "orchestrate": {"requests": 15, "window": 300},  # 15 requests per 5 minutes
            "websocket": {"requests": 100, "window": 60},  # 100 messages per minute
        }

        # Premium user multipliers
        self.premium_multiplier = 3

    async def init_redis(self) -> None:
        """Initialize Redis connection."""
        try:
            self.redis_client = redis.from_url(self.redis_url, decode_responses=True)
            await self.redis_client.ping()
            logger.info("Redis connection established for rate limiting")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            # In production, you might want to fail here
            # For development, we'll continue without rate limiting
            self.redis_client = None

    async def close_redis(self) -> None:
        """Close Redis connection."""
        if self.redis_client:
            await self.redis_client.close()
            logger.info("Redis connection closed")

    def _get_rate_limit_key(self, user_id: str, endpoint_type: str) -> str:
        """Generate Redis key for rate limiting."""
        return f"rate_limit:{endpoint_type}:{user_id}"

    def _get_user_tier_key(self, user_id: str) -> str:
        """Generate Redis key for user tier information."""
        return f"user_tier:{user_id}"

    async def _get_user_multiplier(self, user_id: str) -> float:
        """Get rate limit multiplier based on user tier."""
        if not self.redis_client:
            return 1.0

        try:
            user_tier = await self.redis_client.get(self._get_user_tier_key(user_id))
            if user_tier == "premium":
                return self.premium_multiplier
            elif user_tier == "plus":
                return 2.0
            else:
                return 1.0
        except Exception as e:
            logger.error(f"Error getting user tier for {user_id}: {e}")
            return 1.0

    async def set_user_tier(self, user_id: str, tier: str) -> None:
        """Set user tier (free, plus, premium)."""
        if not self.redis_client:
            return

        try:
            await self.redis_client.set(
                self._get_user_tier_key(user_id),
                tier,
                ex=86400,  # Expire after 24 hours
            )
            logger.info(f"Set user {user_id} tier to {tier}")
        except Exception as e:
            logger.error(f"Error setting user tier for {user_id}: {e}")

    async def check_rate_limit(
        self, user_id: str, endpoint_type: str, increment: bool = True
    ) -> Tuple[bool, Dict[str, Any]]:
        """
        Check if user has exceeded rate limit for endpoint type.

        Args:
            user_id: User identifier
            endpoint_type: Type of endpoint (chat, scripture_search, etc.)
            increment: Whether to increment the counter

        Returns:
            Tuple of (is_allowed, rate_limit_info)
        """
        if not self.redis_client:
            # If Redis is not available, allow all requests
            return True, {"remaining": 999, "reset_time": None}

        if endpoint_type not in self.rate_limits:
            logger.warning(f"Unknown endpoint type: {endpoint_type}")
            return True, {"remaining": 999, "reset_time": None}

        config = self.rate_limits[endpoint_type]
        user_multiplier = await self._get_user_multiplier(user_id)
        max_requests = int(config["requests"] * user_multiplier)
        window_seconds = config["window"]

        key = self._get_rate_limit_key(user_id, endpoint_type)

        try:
            # Use sliding window with Redis pipeline for atomic operations
            current_time = datetime.utcnow()
            window_start = current_time - timedelta(seconds=window_seconds)

            pipe = self.redis_client.pipeline()

            # Remove expired entries
            pipe.zremrangebyscore(key, 0, window_start.timestamp())

            # Count current requests in window
            pipe.zcard(key)

            # Add current request if incrementing
            if increment:
                pipe.zadd(
                    key, {str(current_time.timestamp()): current_time.timestamp()}
                )

            # Set expiration
            pipe.expire(key, window_seconds + 60)  # Buffer for cleanup

            results = await pipe.execute()
            current_requests = results[1]

            if increment:
                current_requests += 1

            # Calculate remaining requests and reset time
            remaining = max(0, max_requests - current_requests)
            reset_time = current_time + timedelta(seconds=window_seconds)

            rate_limit_info = {
                "remaining": remaining,
                "reset_time": reset_time.isoformat(),
                "limit": max_requests,
                "window_seconds": window_seconds,
                "user_tier": (
                    "premium" if user_multiplier >= self.premium_multiplier else "free"
                ),
            }

            is_allowed = current_requests <= max_requests

            if not is_allowed:
                logger.warning(
                    f"Rate limit exceeded for user {user_id} on {endpoint_type}: "
                    f"{current_requests}/{max_requests}"
                )

            return is_allowed, rate_limit_info

        except Exception as e:
            logger.error(f"Error checking rate limit for {user_id}: {e}")
            # On error, allow the request
            return True, {"remaining": 999, "reset_time": None, "error": str(e)}

    async def get_usage_stats(self, user_id: str) -> Dict[str, Any]:
        """Get usage statistics for a user across all endpoints."""
        if not self.redis_client:
            return {}

        stats = {}
        current_time = datetime.utcnow()

        for endpoint_type, config in self.rate_limits.items():
            window_seconds = config["window"]
            window_start = current_time - timedelta(seconds=window_seconds)
            key = self._get_rate_limit_key(user_id, endpoint_type)

            try:
                # Clean up expired entries
                await self.redis_client.zremrangebyscore(
                    key, 0, window_start.timestamp()
                )

                # Get current usage
                current_usage = await self.redis_client.zcard(key)
                user_multiplier = await self._get_user_multiplier(user_id)
                max_requests = int(config["requests"] * user_multiplier)

                stats[endpoint_type] = {
                    "current_usage": current_usage,
                    "limit": max_requests,
                    "remaining": max(0, max_requests - current_usage),
                    "window_seconds": window_seconds,
                    "reset_time": (
                        current_time + timedelta(seconds=window_seconds)
                    ).isoformat(),
                }

            except Exception as e:
                logger.error(f"Error getting usage stats for {endpoint_type}: {e}")
                stats[endpoint_type] = {"error": str(e)}

        return stats

    async def reset_user_limits(
        self, user_id: str, endpoint_type: Optional[str] = None
    ) -> None:
        """Reset rate limits for a user (admin function)."""
        if not self.redis_client:
            return

        try:
            if endpoint_type:
                key = self._get_rate_limit_key(user_id, endpoint_type)
                await self.redis_client.delete(key)
                logger.info(f"Reset rate limit for user {user_id} on {endpoint_type}")
            else:
                # Reset all endpoints for user
                keys = []
                for et in self.rate_limits.keys():
                    keys.append(self._get_rate_limit_key(user_id, et))

                if keys:
                    await self.redis_client.delete(*keys)
                    logger.info(f"Reset all rate limits for user {user_id}")

        except Exception as e:
            logger.error(f"Error resetting rate limits for user {user_id}: {e}")


# Global rate limiter instance
redis_url = os.getenv("REDIS_URL", "redis://localhost:6379")
rate_limiter = RateLimiter(redis_url=redis_url)


async def check_rate_limit(user_id: str, endpoint_type: str) -> Dict[str, Any]:
    """
    Dependency function to check rate limits in FastAPI endpoints.

    Args:
        user_id: User identifier
        endpoint_type: Type of endpoint being accessed

    Returns:
        Rate limit information

    Raises:
        HTTPException: If rate limit is exceeded
    """
    is_allowed, rate_info = await rate_limiter.check_rate_limit(user_id, endpoint_type)

    if not is_allowed:
        # Attempt to compute a more precise seconds-until-reset by inspecting
        # the earliest entry in the user's rate limit ZSET. Fall back to the
        # coarse window_seconds when Redis isn't available or an error occurs.
        seconds_until_reset = int(rate_info.get("window_seconds", 60))
        reset_iso = rate_info.get("reset_time")

        try:
            if rate_limiter.redis_client:
                key = rate_limiter._get_rate_limit_key(user_id, endpoint_type)
                # Get the oldest entry (lowest score) in the ZSET
                earliest = await rate_limiter.redis_client.zrange(
                    key, 0, 0, withscores=True
                )
                if earliest:
                    # earliest is a list like [(member, score)]
                    _member, score = earliest[0]
                    window_seconds = int(rate_info.get("window_seconds", 60))
                    reset_ts = float(score) + window_seconds
                    now_ts = datetime.utcnow().timestamp()
                    seconds_until_reset = max(0, int(reset_ts - now_ts))
                    reset_iso = datetime.utcfromtimestamp(reset_ts).isoformat()
        except Exception as e:
            logger.debug("Failed to compute precise reset time", {"error": str(e)})

        # Human-friendly display
        def _human_readable(sec: int) -> str:
            if sec < 60:
                return f"{sec} second(s)"
            if sec < 3600:
                mins = sec // 60
                return f"{mins} minute(s)"
            hours = sec // 3600
            mins = (sec % 3600) // 60
            if mins:
                return f"{hours} hour(s) and {mins} minute(s)"
            return f"{hours} hour(s)"

        human = _human_readable(seconds_until_reset)
        message = f"Rate limit exceeded. You may use the service again in {human}."

        raise HTTPException(
            status_code=429,
            detail={
                "error": "Rate limit exceeded",
                "message": message,
                "rate_limit_info": {
                    **rate_info,
                    "seconds_until_reset": seconds_until_reset,
                    "reset_time": reset_iso,
                },
            },
            headers={
                "X-RateLimit-Limit": str(rate_info.get("limit", 0)),
                "X-RateLimit-Remaining": str(rate_info.get("remaining", 0)),
                "X-RateLimit-Reset": reset_iso or "",
                "Retry-After": str(seconds_until_reset),
            },
        )

    return rate_info


def rate_limit_headers(rate_info: Dict[str, Any]) -> Dict[str, str]:
    """Generate rate limit headers for response."""
    headers = {}

    if "limit" in rate_info:
        headers["X-RateLimit-Limit"] = str(rate_info["limit"])
    if "remaining" in rate_info:
        headers["X-RateLimit-Remaining"] = str(rate_info["remaining"])
    if "reset_time" in rate_info:
        headers["X-RateLimit-Reset"] = str(rate_info["reset_time"])
    if "window_seconds" in rate_info:
        headers["X-RateLimit-Window"] = str(rate_info["window_seconds"])

    return headers


# Background cleanup task
async def cleanup_expired_rate_limits():
    """Background task to clean up expired rate limit entries."""
    while True:
        try:
            await asyncio.sleep(300)  # Run every 5 minutes

            if not rate_limiter.redis_client:
                continue

            # Get all rate limit keys
            pattern = "rate_limit:*"
            keys = []
            async for key in rate_limiter.redis_client.scan_iter(match=pattern):
                keys.append(key)

            if keys:
                current_time = datetime.utcnow()

                # Clean up expired entries for each key
                for key in keys:
                    try:
                        # Remove entries older than 2 hours
                        cutoff_time = current_time - timedelta(hours=2)
                        await rate_limiter.redis_client.zremrangebyscore(
                            key, 0, cutoff_time.timestamp()
                        )
                    except Exception as e:
                        logger.error(f"Error cleaning up rate limit key {key}: {e}")

                logger.info(f"Cleaned up {len(keys)} rate limit keys")

        except Exception as e:
            logger.error(f"Error in rate limit cleanup task: {e}")
