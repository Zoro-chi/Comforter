"""
Authentication utilities for the Comforter AI API.

This module provides JWT token verification and WebSocket authentication.
"""

import os
from jose import jwt, JWTError
from typing import Dict, Any
from fastapi import HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import logging

logger = logging.getLogger("comforter.auth")

# Get JWT configuration from environment
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "your-secret-key-here")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> Dict[str, Any]:
    """
    FastAPI dependency to verify JWT token and return user information.

    Args:
        credentials: HTTPAuthorizationCredentials from HTTPBearer security

    Returns:
        Dict containing user information from token payload

    Raises:
        HTTPException: If token is invalid or expired
    """
    return await verify_token(credentials.credentials)


async def verify_token(token: str) -> Dict[str, Any]:
    """
    Verify JWT token and return user information.

    Args:
        token: JWT token string

    Returns:
        Dict containing user information from token payload

    Raises:
        HTTPException: If token is invalid or expired
    """
    try:
        # Remove 'Bearer ' prefix if present
        if token.startswith("Bearer "):
            token = token[7:]

        # Decode and verify token
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])

        # Extract user information (accept either 'user_id' or legacy 'id')
        user_id = payload.get("user_id") or payload.get("id")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials - missing user identifier",
                headers={"WWW-Authenticate": "Bearer"},
            )

        # Return normalized user information
        return {
            "user_id": user_id,
            "email": payload.get("email"),
            "name": payload.get("name"),
            "roles": payload.get("roles", []),
            "exp": payload.get("exp"),
            "iat": payload.get("iat"),
        }

    except jwt.ExpiredSignatureError:
        logger.warning(f"Expired token attempted access")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except JWTError as e:
        logger.warning(f"Invalid token attempted access: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        logger.error(f"Token verification error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication service error",
        )


async def verify_websocket_token(token: str) -> Dict[str, Any]:
    """
    Verify JWT token for WebSocket connections.

    Args:
        token: JWT token string

    Returns:
        Dict containing user information from token payload

    Raises:
        Exception: If token is invalid (WebSocket will handle the exception)
    """
    try:
        # Remove 'Bearer ' prefix if present
        if token.startswith("Bearer "):
            token = token[7:]

        # Decode and verify token
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])

        # Extract user information (accept either 'user_id' or legacy 'id')
        user_id = payload.get("user_id") or payload.get("id")
        if user_id is None:
            raise Exception("Invalid token - missing user identifier")

        return {
            "user_id": user_id,
            "email": payload.get("email"),
            "name": payload.get("name"),
            "roles": payload.get("roles", []),
        }

    except jwt.ExpiredSignatureError:
        logger.warning("Expired token attempted WebSocket access")
        raise Exception("Token has expired")
    except JWTError as e:
        logger.warning(f"Invalid token attempted WebSocket access: {e}")
        raise Exception("Invalid token")
    except Exception as e:
        logger.error(f"WebSocket token verification error: {e}")
        raise Exception("Authentication error")


def create_token(user_data: Dict[str, Any], expires_in_hours: int = 24) -> str:
    """
    Create a JWT token for a user.

    Args:
        user_data: User information to encode in token
        expires_in_hours: Token expiration time in hours

    Returns:
        JWT token string
    """
    import datetime

    try:
        # Create payload with expiration
        now = datetime.datetime.utcnow()
        payload = {
            "user_id": user_data.get("user_id"),
            "email": user_data.get("email"),
            "name": user_data.get("name"),
            "roles": user_data.get("roles", []),
            "iat": now,
            "exp": now + datetime.timedelta(hours=expires_in_hours),
        }

        # Create and return token
        token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
        return token

    except Exception as e:
        logger.error(f"Token creation error: {e}")
        raise Exception("Token creation failed")


def get_user_from_token(token: str) -> Dict[str, Any]:
    """
    Extract user information from token without verification (for internal use).

    Args:
        token: JWT token string

    Returns:
        Dict containing user information
    """
    try:
        # Remove 'Bearer ' prefix if present
        if token.startswith("Bearer "):
            token = token[7:]

        # Decode without verification (use only for extracting user info)
        payload = jwt.decode(token, options={"verify_signature": False})

        return {
            "user_id": payload.get("user_id") or payload.get("id"),
            "email": payload.get("email"),
            "name": payload.get("name"),
            "roles": payload.get("roles", []),
        }

    except Exception as e:
        logger.warning(f"Error extracting user from token: {e}")
        return {}


# Rate limiting helper functions
def get_user_id_from_token(token: str) -> str:
    """
    Extract user ID from token for rate limiting purposes.

    Args:
        token: JWT token string

    Returns:
        User ID string or 'anonymous' if extraction fails
    """
    try:
        user_info = get_user_from_token(token)
        return user_info.get("user_id", "anonymous")
    except:
        return "anonymous"


# Token validation middleware
class TokenValidator:
    """
    Token validation middleware for different access levels.
    """

    @staticmethod
    async def require_admin(token_data: Dict[str, Any]) -> bool:
        """Check if user has admin role"""
        roles = token_data.get("roles", [])
        return "admin" in roles or "super_admin" in roles

    @staticmethod
    async def require_premium(token_data: Dict[str, Any]) -> bool:
        """Check if user has premium access"""
        roles = token_data.get("roles", [])
        return any(role in roles for role in ["premium", "admin", "super_admin"])

    @staticmethod
    async def check_feature_access(token_data: Dict[str, Any], feature: str) -> bool:
        """Check if user has access to specific feature"""
        roles = token_data.get("roles", [])

        # Define feature access rules
        feature_roles = {
            "ai_chat": ["user", "premium", "admin", "super_admin"],
            "advanced_search": ["premium", "admin", "super_admin"],
            "custom_devotionals": ["premium", "admin", "super_admin"],
            "bulk_operations": ["admin", "super_admin"],
            "analytics": ["admin", "super_admin"],
        }

        allowed_roles = feature_roles.get(feature, ["admin", "super_admin"])
        return any(role in roles for role in allowed_roles)


# Development/Testing utilities
def create_test_token(user_id: str = "test_user", roles: list = None) -> str:
    """
    Create a test token for development/testing purposes.

    Args:
        user_id: Test user ID
        roles: List of roles for the test user

    Returns:
        JWT token string
    """
    if roles is None:
        roles = ["user"]

    test_data = {
        "user_id": user_id,
        "email": f"{user_id}@test.com",
        "name": f"Test User {user_id}",
        "roles": roles,
    }

    return create_token(test_data)
