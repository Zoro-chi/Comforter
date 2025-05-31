"""
WebSocket Connection Manager for Real-time AI Chat

Manages WebSocket connections for real-time chat with AI agents,
handles connection lifecycle, message routing, and user session management.
"""

import json
import asyncio
import logging
from typing import Dict, List, Optional, Any
from fastapi import WebSocket, WebSocketDisconnect
from datetime import datetime, timezone

logger = logging.getLogger("comforter.websocket")


class ConnectionManager:
    """Manages WebSocket connections for real-time AI communication."""

    def __init__(self):
        # Store active connections by user_id
        self.active_connections: Dict[str, WebSocket] = {}
        # Store connection metadata
        self.connection_info: Dict[str, Dict[str, Any]] = {}

    async def connect(self, websocket: WebSocket, user_id: str) -> None:
        """Accept a new WebSocket connection."""
        await websocket.accept()

        # Close existing connection if user reconnects
        if user_id in self.active_connections:
            await self.disconnect(user_id)

        self.active_connections[user_id] = websocket
        self.connection_info[user_id] = {
            "connected_at": datetime.now(timezone.utc),
            "last_message": None,
            "message_count": 0,
        }

        logger.info(f"User {user_id} connected via WebSocket")

    async def disconnect(self, user_id: str) -> None:
        """Remove a WebSocket connection."""
        if user_id in self.active_connections:
            try:
                websocket = self.active_connections[user_id]
                await websocket.close()
            except Exception as e:
                logger.error(f"Error closing WebSocket for user {user_id}: {e}")
            finally:
                del self.active_connections[user_id]
                if user_id in self.connection_info:
                    del self.connection_info[user_id]
                logger.info(f"User {user_id} disconnected from WebSocket")

    async def send_personal_message(
        self, message: Dict[str, Any], user_id: str
    ) -> bool:
        """Send a message to a specific user."""
        if user_id in self.active_connections:
            try:
                websocket = self.active_connections[user_id]
                await websocket.send_text(json.dumps(message))

                # Update connection info
                if user_id in self.connection_info:
                    self.connection_info[user_id]["last_message"] = datetime.now(
                        timezone.utc
                    )
                    self.connection_info[user_id]["message_count"] += 1

                return True
            except WebSocketDisconnect:
                await self.disconnect(user_id)
                return False
            except Exception as e:
                logger.error(f"Error sending message to user {user_id}: {e}")
                await self.disconnect(user_id)
                return False
        return False

    async def broadcast(self, message: Dict[str, Any]) -> List[str]:
        """Broadcast a message to all connected users."""
        disconnected_users = []

        for user_id in list(self.active_connections.keys()):
            success = await self.send_personal_message(message, user_id)
            if not success:
                disconnected_users.append(user_id)

        return disconnected_users

    def get_connection_count(self) -> int:
        """Get the number of active connections."""
        return len(self.active_connections)

    def get_user_info(self, user_id: str) -> Optional[Dict[str, Any]]:
        """Get connection information for a specific user."""
        return self.connection_info.get(user_id)

    def is_connected(self, user_id: str) -> bool:
        """Check if a user is currently connected."""
        return user_id in self.active_connections

    async def send_typing_indicator(self, user_id: str, is_typing: bool = True) -> bool:
        """Send typing indicator to user."""
        message = {
            "type": "typing",
            "typing": is_typing,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        return await self.send_personal_message(message, user_id)

    async def send_error_message(
        self, user_id: str, error: str, error_code: str = "GENERAL_ERROR"
    ) -> bool:
        """Send error message to user."""
        message = {
            "type": "error",
            "error": error,
            "error_code": error_code,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        return await self.send_personal_message(message, user_id)

    async def send_ai_response(
        self, user_id: str, response: str, metadata: Optional[Dict[str, Any]] = None
    ) -> bool:
        """Send AI response to user."""
        message = {
            "type": "ai_response",
            "message": response,
            "metadata": metadata or {},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        return await self.send_personal_message(message, user_id)

    async def cleanup_stale_connections(self, max_idle_minutes: int = 30) -> List[str]:
        """Clean up connections that have been idle for too long."""
        now = datetime.now(timezone.utc)
        stale_users = []

        for user_id, info in list(self.connection_info.items()):
            last_activity = info.get("last_message") or info.get("connected_at")
            if last_activity:
                idle_time = (now - last_activity).total_seconds() / 60
                if idle_time > max_idle_minutes:
                    stale_users.append(user_id)
                    await self.disconnect(user_id)

        if stale_users:
            logger.info(f"Cleaned up {len(stale_users)} stale connections")

        return stale_users


# Global connection manager instance
manager = ConnectionManager()


async def handle_websocket_message(
    websocket: WebSocket, user_id: str, message_data: Dict[str, Any]
) -> None:
    """
    Handle incoming WebSocket message from user.

    Args:
        websocket: The WebSocket connection
        user_id: User identifier
        message_data: Parsed message data from client
    """
    try:
        message_type = message_data.get("type", "message")

        if message_type == "ping":
            # Handle ping/pong for connection health
            await manager.send_personal_message(
                {"type": "ping", "timestamp": datetime.now(timezone.utc).isoformat()},
                user_id,
            )

        elif message_type == "message":
            # Handle chat message - this will be processed by the orchestrator
            message_content = message_data.get("message", "")
            if message_content.strip():
                # Send typing indicator
                await manager.send_typing_indicator(user_id, True)

                # Process message through AI (this would be called from the main websocket endpoint)
                logger.info(
                    f"Received message from user {user_id}: {message_content[:100]}..."
                )
            else:
                await manager.send_error_message(
                    user_id, "Empty message received", "EMPTY_MESSAGE"
                )

        else:
            await manager.send_error_message(
                user_id, f"Unknown message type: {message_type}", "UNKNOWN_MESSAGE_TYPE"
            )

    except Exception as e:
        logger.error(f"Error handling WebSocket message from user {user_id}: {e}")
        await manager.send_error_message(
            user_id, "Error processing message", "PROCESSING_ERROR"
        )


# Background task to clean up stale connections
async def cleanup_connections_task():
    """Background task to periodically clean up stale connections."""
    while True:
        try:
            await asyncio.sleep(300)  # Run every 5 minutes
            await manager.cleanup_stale_connections(30)  # 30 minute timeout
        except Exception as e:
            logger.error(f"Error in cleanup task: {e}")
