"""
Utils module for Comforter AI service.
"""

# Environment and JSON utilities
from .env_loader import load_environment_variables
from .json_utils import (
    CustomJSONEncoder,
    json_dumps,
    json_loads,
    dump_json,
    load_json,
)

# Authentication utilities
from .auth import (
    create_token,
    verify_token,
    verify_websocket_token,
    get_user_from_token,
    get_user_id_from_token,
    TokenValidator,
    create_test_token,
)

# Rate limiting utilities
from .rate_limiter import (
    RateLimiter,
    check_rate_limit,
    rate_limit_headers,
    cleanup_expired_rate_limits,
)

# Monitoring utilities
from .monitoring import (
    PerformanceMonitor,
    RequestTracker,
    track_request,
    monitor,
    health_check,
    monitoring_background_task,
)

# WebSocket utilities
from .websocket_manager import (
    ConnectionManager,
    handle_websocket_message,
    cleanup_connections_task,
)

# Pydantic models
from .models import (
    # Request models
    ScriptureSearchRequest,
    ChatRequest,
    DevotionalRequest,
    PrayerRequest,
    CommentaryRequest,
    StudyGuideRequest,
    OrchestrationRequest,
    # Response models
    ScriptureSearchResponse,
    ChatResponse,
    DevotionalResponse,
    PrayerResponse,
    CommentaryResponse,
    StudyGuideResponse,
    OrchestrationResponse,
    ErrorResponse,
    # Helper models
    ScriptureVerse,
    StudyGuideLesson,
)

__all__ = [
    # Environment and JSON utilities
    "load_environment_variables",
    "CustomJSONEncoder",
    "json_dumps",
    "json_loads",
    "dump_json",
    "load_json",
    # Authentication utilities
    "create_token",
    "verify_token",
    "verify_websocket_token",
    "get_user_from_token",
    "get_user_id_from_token",
    "TokenValidator",
    "create_test_token",
    # Rate limiting utilities
    "RateLimiter",
    "check_rate_limit",
    "rate_limit_headers",
    "cleanup_expired_rate_limits",
    # Monitoring utilities
    "PerformanceMonitor",
    "RequestTracker",
    "track_request",
    "monitor",
    "health_check",
    "monitoring_background_task",
    # WebSocket utilities
    "ConnectionManager",
    "handle_websocket_message",
    "cleanup_connections_task",
    # Pydantic models
    # Request models
    "ScriptureSearchRequest",
    "ChatRequest",
    "DevotionalRequest",
    "PrayerRequest",
    "CommentaryRequest",
    "StudyGuideRequest",
    "OrchestrationRequest",
    # Response models
    "ScriptureSearchResponse",
    "ChatResponse",
    "DevotionalResponse",
    "PrayerResponse",
    "CommentaryResponse",
    "StudyGuideResponse",
    "OrchestrationResponse",
    "ErrorResponse",
    # Helper models
    "ScriptureVerse",
    "StudyGuideLesson",
]
