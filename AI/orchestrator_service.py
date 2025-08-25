"""
FastAPI wrapper for Comforter AI Orchestrator and Agents# JWT Configuration - load after environment setup
def get_jwt_secret():
    secret = os.getenv("JWT_SECRET") or os.getenv("JWT_SECRET_KEY", "your-secret-key-here")
    if not secret or secret == "your-secret-key-here":
        logger.warning("JWT_SECRET not found, JWT verification will be skipped")
        return None
    logger.info(f"JWT_SECRET configured successfully: {secret[:10]}...")
    return secret

JWT_SECRET = get_jwt_secret()
JWT_ALGORITHM = "HS256"

# Security scheme
security = HTTPBearer()s service provides HTTP endpoints that match the backend aiRoute.ts expectations,
loads user preferences server-side, and coordinates between all AI agents.
"""

import asyncio
import json
import logging
import os
import sys
from datetime import datetime
from typing import Dict, List, Any, Optional
import requests
import aiohttp
from urllib.parse import urljoin

import jwt
from jwt import PyJWTError
import uvicorn
from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# Add parent directory for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import agents
from orchestratorAgent.orchestrator_agent import OrchestratorAgent, OrchestratorRequest
from chatbotAgent.chatbot_agent import ChatbotAgent
from devotionalCreatorAgent.devotional_creator_agent import DevotionalCreatorAgent
from commentaryAgent.commentary_agent import CommentaryAgent
from prayerAssistantAgent.prayer_assistant_agent import PrayerAssistantAgent
from studyGuideAgent.study_guide_agent import StudyGuideAgent
from userProfileAgent.user_profile_agent import UserProfileAgent
from scriptureSearchAgent.scripture_agent import ScriptureSearchAgent
from webSearchAgent.web_search_agent import WebSearchAgent
from baseAgent.base_agent import AgentRequest, AgentResponse

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("orchestrator_service")

# Initialize FastAPI app
app = FastAPI(
    title="Comforter AI Orchestrator Service",
    description="Central AI service for the Comforter application",
    version="1.0.0",
)

# Enable CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# JWT Configuration
JWT_SECRET = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM")

# Security scheme
security = HTTPBearer()

# Get backend URL from environment
BACKEND_URL = os.getenv("BACKEND_URL")

if not JWT_SECRET:
    logger.warning("JWT_SECRET not found, JWT verification will be skipped")

# Initialize agents
orchestrator = OrchestratorAgent()
chatbot = ChatbotAgent()
devotional_creator = DevotionalCreatorAgent()
commentary_agent = CommentaryAgent()
prayer_assistant = PrayerAssistantAgent()
study_guide_agent = StudyGuideAgent()
user_profile_agent = UserProfileAgent()
scripture_search = ScriptureSearchAgent()
web_search = WebSearchAgent()

logger.info("All agents initialized successfully")

# === Request/Response Models ===


class BaseAIRequest(BaseModel):
    """Base request model for all AI endpoints"""

    user_id: Optional[str] = Field(None, description="User ID for personalization")
    conversation_id: Optional[str] = Field(
        None, description="Conversation ID for context"
    )
    conversation_history: Optional[List[Dict[str, Any]]] = Field(default_factory=list)


class ChatRequest(BaseAIRequest):
    """Chat request model"""

    message: str = Field(..., description="User message")
    use_name: bool = Field(True, description="Use user's name in responses")


class DevotionalRequest(BaseAIRequest):
    """Devotional generation request"""

    theme: Optional[str] = Field(None, description="Theme for devotional")
    verse_reference: Optional[str] = Field(None, description="Scripture reference")
    length: str = Field("medium", description="Devotional length: short, medium, long")


class CommentaryRequest(BaseAIRequest):
    """Commentary generation request"""

    verse_text: str = Field(..., description="Bible verse text for commentary")
    verse_reference: Optional[str] = Field(None, description="Scripture reference")
    commentary_type: str = Field(
        "complete",
        description="Type of commentary: historical, theological, practical, or complete",
    )
    depth: str = Field(
        "standard", description="Commentary depth: basic, standard, detailed"
    )


class PrayerRequest(BaseAIRequest):
    """Prayer generation request"""

    prompt: str = Field(..., description="Prayer prompt or request")
    tone: str = Field(
        "reverent", description="Prayer tone: reverent, conversational, liturgical"
    )
    length: str = Field("medium", description="Prayer length: short, medium, long")
    use_name: bool = Field(True, description="Use user's name in prayer")


class StudyGuideRequest(BaseAIRequest):
    """Study guide generation request"""

    topic: str = Field(..., description="Study topic")
    verse_reference: Optional[str] = Field(None, description="Scripture reference")
    difficulty: str = Field(
        "intermediate", description="Difficulty: beginner, intermediate, advanced"
    )


class UserProfileRequest(BaseAIRequest):
    """User profile analysis request"""

    profile_data: Dict[str, Any] = Field(
        ..., description="User profile data to analyze"
    )


class ScriptureSearchRequest(BaseAIRequest):
    """Scripture search request"""

    query: str = Field(..., description="Search query")
    translation: str = Field("ESV", description="Bible translation")


class OrchestrationRequest(BaseAIRequest):
    """Multi-agent orchestration request"""

    query: str = Field(..., description="Complex query requiring multiple agents")
    enable_multi_agent: bool = Field(
        True, description="Enable multi-agent coordination"
    )


# === User Preferences Models ===


class UserPreferences(BaseModel):
    """User preferences for personalization"""

    display_name: Optional[str] = None
    tradition: Optional[str] = None
    scripture_version: Optional[str] = "ESV"
    conversation_style: Optional[str] = "devotional"
    content_focus: Optional[List[str]] = Field(default_factory=list)
    use_name_in_ai: bool = True
    language: Optional[str] = "en"


# === Authentication & User Context ===


async def verify_jwt_token(request: Request) -> Optional[Dict[str, Any]]:
    """Verify JWT token from backend and extract user info"""
    try:
        # Get token from Authorization header
        auth_header = request.headers.get("Authorization")
        if not auth_header:
            logger.warning("No Authorization header found")
            return None

        # Extract token from "Bearer <token>" format
        if not auth_header.startswith("Bearer "):
            logger.warning("Invalid Authorization header format")
            return None

        token = auth_header[7:]  # Remove "Bearer " prefix

        logger.info(f"Attempting to verify JWT token (first 50 chars): {token[:50]}...")
        logger.info(f"Using JWT_SECRET: {JWT_SECRET[:10] if JWT_SECRET else 'None'}...")

        if not JWT_SECRET or JWT_SECRET == "your-secret-key-here":
            logger.error("JWT_SECRET is not properly configured!")
            return None  # Decode and verify the JWT token
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])

        # Extract user information
        user_info = {
            "id": payload.get("id"),
            "user_id": payload.get("id"),  # Normalize to user_id
            "email": payload.get("email"),
            "name": payload.get("name"),
            "roles": payload.get("roles", ["user"]),
            "exp": payload.get("exp"),
            "iat": payload.get("iat"),
        }

        logger.info(f"Successfully verified JWT for user: {user_info['id']}")
        return user_info

    except jwt.ExpiredSignatureError:
        logger.warning("JWT token has expired")
        return None
    except PyJWTError as e:
        logger.error(f"JWT verification failed: {str(e)}")
        logger.error(f"JWT error type: {type(e)}")
        return None
    except Exception as e:
        logger.error(f"Error verifying JWT token: {str(e)}")
        logger.error(f"Error type: {type(e)}")
        import traceback

        logger.error(f"Full traceback: {traceback.format_exc()}")
        return None


async def get_current_user(request: Request) -> Dict[str, Any]:
    """FastAPI dependency to get current authenticated user"""
    user_info = await verify_jwt_token(request)
    if not user_info:
        raise HTTPException(
            status_code=401, detail="Invalid or missing authentication token"
        )
    return user_info


async def load_user_preferences(
    user_id: str, auth_header: Optional[str] = None
) -> UserPreferences:
    """Load user preferences from the backend."""
    try:
        logger.info(f"Loading preferences for user_id: {user_id}")

        # Make request to backend user API. Prefer BACKEND_URL env var; inside Docker use the backend service name.
        backend_url = os.getenv("BACKEND_URL") or "http://backend:3000"
        url = f"{backend_url}/api/users/{user_id}"

        # Make the HTTP request
        headers = {}
        if auth_header:
            headers["Authorization"] = auth_header

        async with aiohttp.ClientSession() as session:
            async with session.get(url, headers=headers) as response:
                if response.status == 200:
                    data = await response.json()
                    logger.info(f"Successfully loaded user data: {data}")

                    # Extract user data from the backend response structure
                    if "response" in data and "data" in data["response"]:
                        user_data = data["response"]["data"]
                        logger.info(f"Extracted user data: {user_data}")

                        # Get the preferences object from user data
                        prefs_data = user_data.get("preferences", {})
                        user_name = user_data.get(
                            "name", None
                        )  # Don't use "Friend" as default

                        return UserPreferences(
                            display_name=user_name,  # Use the user's name as display name
                            tradition=prefs_data.get("tradition"),
                            scripture_version=prefs_data.get(
                                "scripture_version", "ESV"
                            ),
                            conversation_style=prefs_data.get(
                                "conversation_style", "devotional"
                            ),
                            content_focus=prefs_data.get("content_focus", []),
                            use_name_in_ai=prefs_data.get("use_name_in_ai", True),
                            language=prefs_data.get("language", "en"),
                        )
                    else:
                        logger.warning(f"Unexpected response structure: {data}")
                        return UserPreferences()  # Return default preferences
                else:
                    logger.error(f"Failed to load user data. Status: {response.status}")
                    error_text = await response.text()
                    logger.error(f"Error response: {error_text}")
                    return UserPreferences()  # Return default preferences

    except Exception as e:
        logger.error(f"Error loading user preferences: {str(e)}")
        return UserPreferences()  # Return default preferences


def build_personalized_prompt(
    base_prompt: str, prefs: UserPreferences, use_name: bool = True
) -> str:
    """Build a personalized prompt using user preferences"""

    # Determine name usage
    display_name = None
    if use_name and prefs.use_name_in_ai and (prefs.display_name):
        display_name = prefs.display_name

    logger.info(
        f"Building personalized prompt: use_name={use_name}, prefs.use_name_in_ai={prefs.use_name_in_ai}, prefs.display_name='{prefs.display_name}', final display_name='{display_name}'"
    )

    # Build personalization context
    personalization_parts = []

    if display_name:
        personalization_parts.append(
            f"Address the user as '{display_name}' in a warm, pastoral way."
        )
    else:
        personalization_parts.append(
            "Write in a warm, personal tone without using generic greetings like 'Friend'. Begin directly with meaningful, personal content."
        )

    if prefs.tradition:
        personalization_parts.append(
            f"User's tradition: {prefs.tradition}. Tailor language and references appropriately."
        )

    if prefs.conversation_style:
        style_guidance = {
            "devotional": "Use reflective, Scripture-anchored language with gentle pastoral tone.",
            "conversational": "Use warm, modern, relatable language as if talking to a close friend.",
            "liturgical": "Use more formal, structured language with reverent phrasing.",
            "encouraging": "Focus on hope, encouragement, and uplifting language.",
        }
        guidance = style_guidance.get(
            prefs.conversation_style, "Use appropriate spiritual tone."
        )
        personalization_parts.append(
            f"Conversation style: {prefs.conversation_style}. {guidance}"
        )

    if prefs.scripture_version:
        personalization_parts.append(
            f"When quoting Scripture, use {prefs.scripture_version} translation and include citations."
        )

    if prefs.content_focus:
        focus_str = ", ".join(prefs.content_focus)
        personalization_parts.append(
            f"User focuses on: {focus_str}. Include relevant context when appropriate."
        )

    # Combine base prompt with personalization
    personalization_context = "\n".join(personalization_parts)

    return f"""User Context:
{personalization_context}

Instructions:
{base_prompt}

Remember to:
- Be warm and pastoral in tone
- Include Scripture references when relevant  
- Respect the user's tradition and preferences
- Keep responses appropriate for spiritual guidance"""


# === Health Check ===


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "services": {
            "orchestrator": "ready",
            "chatbot": "ready",
            "devotional_creator": "ready",
            "commentary": "ready",
            "prayer_assistant": "ready",
            "study_guide": "ready",
            "user_profile": "ready",
            "scripture_search": "ready",
            "web_search": "ready",
        },
    }


# === AI Endpoints ===


@app.post("/ai/chat")
async def ai_chat(
    request: ChatRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """AI Chat endpoint with personalization"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        # Load user preferences (forward incoming Authorization header)
        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build personalized prompt
        base_prompt = f"The user said: '{request.message}'. Provide a thoughtful, spiritual response that offers comfort, guidance, or insight as appropriate."
        personalized_prompt = build_personalized_prompt(
            base_prompt, prefs, request.use_name
        )

        # Create agent request with personalization
        agent_request = AgentRequest(
            request_id=f"chat_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=personalized_prompt,
            metadata={
                "conversation_id": request.conversation_id,
                "conversation_history": request.conversation_history,
                "original_message": request.message,
                "personalization": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "style": prefs.conversation_style,
                    "scripture_version": prefs.scripture_version,
                },
            },
        )

        # Process with chatbot agent
        response = await chatbot.process_request(agent_request)

        return {
            "message": response.content,
            "conversation_id": request.conversation_id,
            "ai_meta": {
                "used_prefs": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "conversation_style": prefs.conversation_style,
                    "scripture_version": prefs.scripture_version,
                    "used_name": request.use_name
                    and prefs.use_name_in_ai
                    and bool(prefs.display_name),
                },
                "agent": "chatbot",
                "timestamp": datetime.utcnow().isoformat(),
            },
        }

    except Exception as e:
        logger.error(f"Error in ai_chat: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/devotionals/generate")
async def generate_devotional(
    request: DevotionalRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate devotional with personalization"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build personalized context
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.conversation_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        agent_request = AgentRequest(
            request_id=f"devotional_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.theme or "Daily devotional",
            metadata={
                "verse_reference": request.verse_reference,
                "length": request.length,
                "personalization": context,
                "scripture_version": context["scripture_version"],
            },
        )

        response = await devotional_creator.process_request(agent_request)

        return {
            "devotional": response.content,
            "ai_meta": {
                "used_prefs": context,
                "agent": "devotional_creator",
                "timestamp": datetime.utcnow().isoformat(),
            },
        }

    except Exception as e:
        logger.error(f"Error in generate_devotional: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/commentary/generate")
async def generate_commentary(
    request: CommentaryRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate commentary with personalization"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build personalized context
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.conversation_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        agent_request = AgentRequest(
            request_id=f"commentary_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.verse_text,
            metadata={
                "verse_reference": request.verse_reference,
                "commentary_type": request.commentary_type,
                "depth": request.depth,
                "personalization": context,
                "scripture_version": context["scripture_version"],
                "verse_content": request.verse_text,  # Pass full verse content for multi-verse support
            },
        )

        response = await commentary_agent.process_request(agent_request)

        return {
            "commentary": response.content,
            "ai_meta": {
                "used_prefs": context,
                "agent": "commentary",
                "timestamp": datetime.utcnow().isoformat(),
            },
        }

    except Exception as e:
        logger.error(f"Error in generate_commentary: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/prayers/generate")
async def generate_prayer(
    request: PrayerRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate prayer with personalization"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        # Get Authorization header from the actual HTTP request
        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)
        logger.info(
            f"Loaded preferences for user {user_id}: display_name='{prefs.display_name}', use_name_in_ai={prefs.use_name_in_ai}, use_name={request.use_name}"
        )

        # Build personalized prayer prompt
        base_prompt = f"""Generate a {request.tone} prayer in {request.length} length about: {request.prompt}
        
        Prayer requirements:
        - Use {request.tone} tone throughout
        - Make it {request.length} in length
        - Include relevant Scripture when appropriate
        - End with "Amen"
        - Be pastorally sensitive and biblically grounded"""

        personalized_prompt = build_personalized_prompt(
            base_prompt, prefs, request.use_name
        )

        # Import the prayer assistant models
        from prayerAssistantAgent.prayer_assistant_agent import (
            PrayerRequest as PrayerAgentRequest,
            PrayerPreferences,
        )

        # Create prayer preferences from user preferences and request
        prayer_prefs = PrayerPreferences(
            style=request.tone,
            length=request.length,
            include_scripture=True,
            language="english",
        )

        # Create prayer assistant request
        prayer_request = PrayerAgentRequest(
            request_id=f"prayer_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            type="general",  # Default type, could be enhanced to parse from prompt
            topics=[request.prompt],
            context=personalized_prompt,
            preferences=prayer_prefs,
        )

        response = await prayer_assistant.process(prayer_request)

        return {
            "prayer": response.prayer_text,
            "scripture_references": response.scripture_references or [],
            "prayer_type": response.prayer_type,
            "ai_meta": {
                "used_prefs": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "conversation_style": prefs.conversation_style,
                    "scripture_version": prefs.scripture_version,
                    "used_name": request.use_name
                    and prefs.use_name_in_ai
                    and bool(prefs.display_name),
                },
                "agent": "prayer_assistant",
                "timestamp": datetime.utcnow().isoformat(),
                "tone": request.tone,
                "length": request.length,
            },
        }

    except Exception as e:
        logger.error(f"Error in generate_prayer: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/study-guides/generate")
async def generate_study_guide(
    request: StudyGuideRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate study guide with personalization"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build personalized context
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.conversation_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        agent_request = AgentRequest(
            request_id=f"study_guide_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.topic,
            metadata={
                "verse_reference": request.verse_reference,
                "difficulty": request.difficulty,
                "personalization": context,
                "scripture_version": context["scripture_version"],
            },
        )

        response = await study_guide_agent.process_request(agent_request)

        return {
            "study_guide": response.content,
            "ai_meta": {
                "used_prefs": context,
                "agent": "study_guide",
                "timestamp": datetime.utcnow().isoformat(),
            },
        }

    except Exception as e:
        logger.error(f"Error in generate_study_guide: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/scripture/search")
async def search_scripture(
    request: ScriptureSearchRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Search scripture with user preferences"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build personalized context
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.conversation_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        agent_request = AgentRequest(
            request_id=f"scripture_search_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.query,
            metadata={
                "translation": request.translation or context["scripture_version"],
                "personalization": context,
            },
        )

        response = await scripture_search.process_request(agent_request)

        return {
            "results": response.content,
            "ai_meta": {
                "used_prefs": context,
                "agent": "scripture_search",
                "timestamp": datetime.utcnow().isoformat(),
            },
        }

    except Exception as e:
        logger.error(f"Error in search_scripture: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/user-profile/analyze")
async def analyze_user_profile(
    request: UserProfileRequest, user_info: Dict[str, Any] = Depends(get_current_user)
):
    """Analyze user profile and provide insights"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        prefs = await load_user_preferences(user_id)

        base_prompt = f"""Analyze the following user profile data and provide spiritual insights and recommendations:
        
        Profile Data: {json.dumps(request.profile_data, indent=2)}
        
        Please provide:
        1. Spiritual growth observations
        2. Recommended content areas
        3. Suggested prayer focuses
        4. Scripture recommendations
        
        Be encouraging and constructive in your analysis."""

        personalized_prompt = build_personalized_prompt(
            base_prompt, prefs, use_name=True
        )

        agent_request = AgentRequest(
            request_id=f"profile_analysis_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=personalized_prompt,
            metadata={
                "profile_data": request.profile_data,
                "personalization": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "style": prefs.conversation_style,
                },
            },
        )

        response = await user_profile_agent.process_request(agent_request)

        return {
            "analysis": response.content,
            "ai_meta": {
                "used_prefs": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "conversation_style": prefs.conversation_style,
                },
                "agent": "user_profile",
                "timestamp": datetime.utcnow().isoformat(),
            },
        }

    except Exception as e:
        logger.error(f"Error in analyze_user_profile: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/orchestrate")
async def orchestrate_request(
    request: OrchestrationRequest, user_info: Dict[str, Any] = Depends(get_current_user)
):
    """Multi-agent orchestration with personalization"""
    try:
        # Use authenticated user's ID
        user_id = request.user_id or user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        prefs = await load_user_preferences(user_id)

        # Build personalized orchestration prompt
        base_prompt = f"""Complex query requiring potential multi-agent coordination: {request.query}
        
        Please analyze this request and coordinate with appropriate agents to provide a comprehensive response.
        Consider using multiple agents if needed for a complete answer."""

        personalized_prompt = build_personalized_prompt(
            base_prompt, prefs, use_name=True
        )

        orchestrator_request = OrchestratorRequest(
            request_id=f"orchestrate_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=personalized_prompt,
            user_preferences={
                "display_name": prefs.display_name,
                "tradition": prefs.tradition,
                "scripture_version": prefs.scripture_version,
                "conversation_style": prefs.conversation_style,
                "content_focus": prefs.content_focus,
                "use_name_in_ai": prefs.use_name_in_ai,
            },
            conversation_history=request.conversation_history,
            enable_multi_agent=request.enable_multi_agent,
            metadata={
                "original_query": request.query,
                "conversation_id": request.conversation_id,
                "personalization": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "style": prefs.conversation_style,
                },
            },
        )

        response = await orchestrator.process_request(orchestrator_request)

        return {
            "response": response.content,
            "ai_meta": {
                "used_prefs": {
                    "display_name": prefs.display_name,
                    "tradition": prefs.tradition,
                    "conversation_style": prefs.conversation_style,
                    "scripture_version": prefs.scripture_version,
                },
                "agent": "orchestrator",
                "timestamp": datetime.utcnow().isoformat(),
                "multi_agent": request.enable_multi_agent,
            },
        }

    except Exception as e:
        logger.error(f"Error in orchestrate_request: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Error handling middleware
@app.exception_handler(404)
async def not_found_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=404, content={"detail": "Endpoint not found"})


@app.exception_handler(500)
async def internal_error_handler(request: Request, exc: HTTPException):
    logger.error(f"Internal server error: {exc.detail}")
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "service": "orchestrator",
        "version": "1.0.0",
    }


# Root endpoint
@app.get("/")
async def root():
    return {
        "message": "Comforter AI Orchestrator Service",
        "status": "active",
        "endpoints": [
            "/ai/chat",
            "/ai/prayers/generate",
            "/ai/devotionals/generate",
            "/ai/commentary/generate",
            "/ai/study-guides/generate",
            "/ai/scripture/search",
            "/ai/user-profile/analyze",
            "/ai/orchestrate",
            "/health",
        ],
        "timestamp": datetime.utcnow().isoformat(),
    }


if __name__ == "__main__":
    import uvicorn

    # Configure logging
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    )

    logger.info("Starting Comforter AI Orchestrator Service...")

    # Run the server
    uvicorn.run(
        "orchestrator_service:app",
        host="0.0.0.0",
        port=8080,
        reload=False,
        access_log=True,
    )

# === Startup ===

if __name__ == "__main__":
    port = int(os.getenv("PORT", "8080"))
    host = os.getenv("HOST", "0.0.0.0")

    logger.info(f"Starting Orchestrator Service on {host}:{port}")
    uvicorn.run(app, host=host, port=port)
