"""
Monitoring and Analytics for AI API

Provides comprehensive monitoring, metrics collection, and analytics
for AI API performance, usage patterns, and system health.
"""

import time
import logging
from typing import Dict, Any, Optional, List
from datetime import datetime, timezone
from prometheus_client import (
    Counter,
    Histogram,
    Gauge,
    generate_latest,
    CONTENT_TYPE_LATEST,
)
from fastapi import Request, Response
import asyncio
import json

logger = logging.getLogger("comforter.monitoring")

# Prometheus metrics
REQUEST_COUNT = Counter(
    "ai_api_requests_total",
    "Total number of AI API requests",
    ["method", "endpoint", "status_code", "user_tier"],
)

REQUEST_DURATION = Histogram(
    "ai_api_request_duration_seconds",
    "Time spent processing AI API requests",
    ["method", "endpoint", "agent_type"],
)

ACTIVE_CONNECTIONS = Gauge(
    "ai_api_active_websocket_connections", "Number of active WebSocket connections"
)

AI_RESPONSE_TIME = Histogram(
    "ai_agent_response_time_seconds",
    "Time taken by AI agents to generate responses",
    ["agent_type", "request_type"],
)

CACHE_HITS = Counter("ai_api_cache_hits_total", "Number of cache hits", ["cache_type"])

CACHE_MISSES = Counter(
    "ai_api_cache_misses_total", "Number of cache misses", ["cache_type"]
)

ERROR_COUNT = Counter(
    "ai_api_errors_total",
    "Total number of API errors",
    ["error_type", "endpoint", "agent_type"],
)

RATE_LIMIT_HITS = Counter(
    "ai_api_rate_limit_hits_total",
    "Number of rate limit violations",
    ["endpoint", "user_tier"],
)

TOKEN_USAGE = Counter(
    "ai_api_token_usage_total",
    "Total tokens used by AI models",
    ["model", "agent_type", "request_type"],
)


class PerformanceMonitor:
    """Monitors API performance and collects analytics."""

    def __init__(self):
        self.request_logs: List[Dict[str, Any]] = []
        self.max_log_entries = 10000

    def log_request(
        self,
        method: str,
        endpoint: str,
        status_code: int,
        duration: float,
        user_id: Optional[str] = None,
        user_tier: str = "free",
        agent_type: Optional[str] = None,
        error: Optional[str] = None,
    ) -> None:
        """Log request details for analytics."""

        # Update Prometheus metrics
        REQUEST_COUNT.labels(
            method=method,
            endpoint=endpoint,
            status_code=status_code,
            user_tier=user_tier,
        ).inc()

        if agent_type:
            REQUEST_DURATION.labels(
                method=method, endpoint=endpoint, agent_type=agent_type
            ).observe(duration)

        # Log to internal storage
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "method": method,
            "endpoint": endpoint,
            "status_code": status_code,
            "duration": duration,
            "user_id": user_id,
            "user_tier": user_tier,
            "agent_type": agent_type,
            "error": error,
        }

        self.request_logs.append(log_entry)

        # Trim logs if needed
        if len(self.request_logs) > self.max_log_entries:
            self.request_logs = self.request_logs[-self.max_log_entries :]

    def log_ai_response_time(
        self, agent_type: str, request_type: str, duration: float
    ) -> None:
        """Log AI agent response time."""
        AI_RESPONSE_TIME.labels(
            agent_type=agent_type, request_type=request_type
        ).observe(duration)

    def log_cache_event(self, cache_type: str, hit: bool) -> None:
        """Log cache hit or miss."""
        if hit:
            CACHE_HITS.labels(cache_type=cache_type).inc()
        else:
            CACHE_MISSES.labels(cache_type=cache_type).inc()

    def log_error(
        self,
        error_type: str,
        endpoint: str,
        agent_type: Optional[str] = None,
        error_details: Optional[str] = None,
    ) -> None:
        """Log error occurrence."""
        ERROR_COUNT.labels(
            error_type=error_type, endpoint=endpoint, agent_type=agent_type or "unknown"
        ).inc()

        logger.error(
            f"API Error - Type: {error_type}, Endpoint: {endpoint}, Details: {error_details}"
        )

    def log_rate_limit_hit(self, endpoint: str, user_tier: str) -> None:
        """Log rate limit violation."""
        RATE_LIMIT_HITS.labels(endpoint=endpoint, user_tier=user_tier).inc()

    def log_token_usage(
        self, model: str, agent_type: str, request_type: str, tokens: int
    ) -> None:
        """Log token usage for AI models."""
        TOKEN_USAGE.labels(
            model=model, agent_type=agent_type, request_type=request_type
        ).inc(tokens)

    def update_active_connections(self, count: int) -> None:
        """Update active WebSocket connections count."""
        ACTIVE_CONNECTIONS.set(count)

    def get_metrics(self) -> str:
        """Get Prometheus metrics in text format."""
        return generate_latest()

    def get_analytics_summary(self, hours: int = 24) -> Dict[str, Any]:
        """Get analytics summary for the last N hours."""
        from datetime import timedelta

        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=hours)

        # Filter recent logs
        recent_logs = [
            log
            for log in self.request_logs
            if datetime.fromisoformat(log["timestamp"]) > cutoff_time
        ]

        if not recent_logs:
            return {"message": "No data available for the specified time period"}

        # Calculate statistics
        total_requests = len(recent_logs)
        avg_duration = sum(log["duration"] for log in recent_logs) / total_requests

        # Status code distribution
        status_codes = {}
        for log in recent_logs:
            status = log["status_code"]
            status_codes[status] = status_codes.get(status, 0) + 1

        # Agent type distribution
        agent_types = {}
        for log in recent_logs:
            agent = log.get("agent_type", "unknown")
            agent_types[agent] = agent_types.get(agent, 0) + 1

        # User tier distribution
        user_tiers = {}
        for log in recent_logs:
            tier = log.get("user_tier", "unknown")
            user_tiers[tier] = user_tiers.get(tier, 0) + 1

        # Error rate
        error_logs = [log for log in recent_logs if log["status_code"] >= 400]
        error_rate = len(error_logs) / total_requests if total_requests > 0 else 0

        return {
            "time_period_hours": hours,
            "total_requests": total_requests,
            "average_duration_seconds": round(avg_duration, 3),
            "error_rate": round(error_rate, 3),
            "status_code_distribution": status_codes,
            "agent_type_distribution": agent_types,
            "user_tier_distribution": user_tiers,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    def get_top_endpoints(
        self, limit: int = 10, hours: int = 24
    ) -> List[Dict[str, Any]]:
        """Get most frequently used endpoints."""
        from collections import Counter
        from datetime import timedelta

        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=hours)

        recent_logs = [
            log
            for log in self.request_logs
            if datetime.fromisoformat(log["timestamp"]) > cutoff_time
        ]

        endpoint_counts = Counter(log["endpoint"] for log in recent_logs)

        return [
            {
                "endpoint": endpoint,
                "request_count": count,
                "percentage": (
                    round((count / len(recent_logs)) * 100, 2) if recent_logs else 0
                ),
            }
            for endpoint, count in endpoint_counts.most_common(limit)
        ]

    def get_performance_trends(self, hours: int = 24) -> Dict[str, Any]:
        """Get performance trends over time."""
        from datetime import timedelta
        import statistics

        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=hours)

        recent_logs = [
            log
            for log in self.request_logs
            if datetime.fromisoformat(log["timestamp"]) > cutoff_time
        ]

        if not recent_logs:
            return {"message": "No data available"}

        durations = [log["duration"] for log in recent_logs]

        return {
            "min_duration": min(durations),
            "max_duration": max(durations),
            "avg_duration": statistics.mean(durations),
            "median_duration": statistics.median(durations),
            "p95_duration": (
                statistics.quantiles(durations, n=20)[18]
                if len(durations) > 20
                else max(durations)
            ),
            "p99_duration": (
                statistics.quantiles(durations, n=100)[98]
                if len(durations) > 100
                else max(durations)
            ),
            "total_requests": len(recent_logs),
        }


# Global monitor instance
monitor = PerformanceMonitor()


def track_request(
    request: Request,
    response: Response,
    start_time: float,
    user_id: Optional[str] = None,
    user_tier: str = "free",
    agent_type: Optional[str] = None,
    error: Optional[str] = None,
) -> None:
    """Track request metrics."""
    duration = time.time() - start_time

    monitor.log_request(
        method=request.method,
        endpoint=str(request.url.path),
        status_code=response.status_code,
        duration=duration,
        user_id=user_id,
        user_tier=user_tier,
        agent_type=agent_type,
        error=error,
    )


class RequestTracker:
    """Context manager for tracking request performance."""

    def __init__(
        self, agent_type: str, request_type: str, user_id: Optional[str] = None
    ):
        self.agent_type = agent_type
        self.request_type = request_type
        self.user_id = user_id
        self.start_time = None

    def __enter__(self):
        self.start_time = time.time()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.start_time:
            duration = time.time() - self.start_time
            monitor.log_ai_response_time(self.agent_type, self.request_type, duration)

            # Log error if exception occurred
            if exc_type:
                monitor.log_error(
                    error_type=exc_type.__name__,
                    endpoint=f"{self.agent_type}_{self.request_type}",
                    agent_type=self.agent_type,
                    error_details=str(exc_val) if exc_val else None,
                )


async def health_check() -> Dict[str, Any]:
    """Perform system health check."""
    try:
        # Check recent performance
        recent_summary = monitor.get_analytics_summary(hours=1)

        # Determine health status
        error_rate = recent_summary.get("error_rate", 0)
        avg_duration = recent_summary.get("average_duration_seconds", 0)

        status = "healthy"
        if error_rate > 0.1:  # More than 10% error rate
            status = "degraded"
        if error_rate > 0.25:  # More than 25% error rate
            status = "unhealthy"
        if avg_duration > 30:  # More than 30 seconds average
            status = "slow"

        return {
            "status": status,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "metrics": {
                "error_rate": error_rate,
                "average_duration": avg_duration,
                "total_requests_last_hour": recent_summary.get("total_requests", 0),
            },
            "services": {
                "ai_orchestrator": "operational",
                "rate_limiter": "operational",
                "websocket_manager": "operational",
            },
        }

    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return {
            "status": "unhealthy",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "error": str(e),
        }


# Background monitoring task
async def monitoring_background_task():
    """Background task for monitoring and cleanup."""
    while True:
        try:
            await asyncio.sleep(60)  # Run every minute

            # Log current metrics
            logger.info("Monitoring heartbeat - system operational")

            # You could add more background monitoring tasks here
            # like checking database connections, external service health, etc.

        except Exception as e:
            logger.error(f"Error in monitoring background task: {e}")
