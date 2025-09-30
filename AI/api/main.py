"""
Comforter AI API Service

Main FastAPI application for the Comforter AI system.
Provides endpoints for all AI agents through the orchestrator.
"""

import os
import sys
import json
import asyncio
import logging
import time
from typing import Dict, List, Any, Optional
from fastapi import (
    FastAPI,
    HTTPException,
    Depends,
    WebSocket,
    WebSocketDisconnect,
    Response,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer
from fastapi.responses import JSONResponse
import uvicorn

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import orchestrator and utilities
from orchestratorAgent.orchestrator_agent import OrchestratorAgent, RequestType
from utils.auth import verify_token, verify_websocket_token, get_current_user
from utils.models import *
from utils.token_monitor import token_monitor
from utils.websocket_manager import (
    manager as websocket_manager,
    handle_websocket_message,
)
from utils.rate_limiter import rate_limiter, check_rate_limit, rate_limit_headers
from utils.monitoring import monitor, track_request, RequestTracker, health_check

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("comforter.api")

# Initialize FastAPI app
app = FastAPI(
    title="Comforter AI Service",
    description="AI-powered Bible study and spiritual guidance API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

# Initialize orchestrator
orchestrator = OrchestratorAgent()


@app.on_event("startup")
async def startup_event():
    """Initialize services on startup."""
    await rate_limiter.init_redis()
    logger.info("AI API service started successfully")


@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown."""
    await rate_limiter.close_redis()
    logger.info("AI API service stopped")


# Global error handler
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error(f"Global exception: {exc}")
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# Health check endpoint
@app.get("/health", tags=["System"])
async def health_check():
    """Health check endpoint"""
    try:
        # Check orchestrator health
        health_status = {
            "status": "healthy",
            "timestamp": asyncio.get_event_loop().time(),
            "agents": (
                orchestrator.get_agent_status()
                if hasattr(orchestrator, "get_agent_status")
                else "available"
            ),
        }
        return health_status
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=503, content={"status": "unhealthy", "error": str(e)}
        )


# Root endpoint
@app.get("/", tags=["System"])
async def root():
    """Root endpoint with API information"""
    return {
        "message": "Comforter AI Service",
        "version": "1.0.0",
        "status": "online",
        "endpoints": {
            "scripture_search": "/ai/scripture/search",
            "chat": "/ai/chat",
            "chat_websocket": "/ai/chat/ws/{user_id}",
            "devotional_generation": "/ai/devotionals/generate",
            "prayer_generation": "/ai/prayers/generate",
            "commentary_generation": "/ai/commentary/generate",
            "study_guide_generation": "/ai/study-guides/generate",
            "orchestration": "/ai/orchestrate",
            "health": "/health",
            "docs": "/docs",
        },
    }


# Scripture Search
@app.post(
    "/ai/scripture/search", response_model=ScriptureSearchResponse, tags=["Scripture"]
)
async def search_scripture(
    request: ScriptureSearchRequest, token_data: dict = Depends(verify_token)
):
    """Search for Bible verses using AI-powered semantic search"""
    try:
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "scripture_search")

        # Track request
        with RequestTracker("scripture_search", "search", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.SCRIPTURE_SEARCH,
                "query": request.query,
                "limit": request.limit,
                "context": request.context,
                "user_id": request.user_id,
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            # Debug: log the exact orchestrator response for commentary requests (truncated)
            try:
                logger.debug(
                    "Orchestrator response for commentary (truncated): %s",
                    json.dumps(response or {}, default=str)[:4000],
                )
            except Exception:
                logger.debug("Failed to stringify orchestrator response for commentary")

            # Format response
            verses = []
            if response and "scripture_results" in response:
                for verse in response["scripture_results"]:
                    verses.append(
                        ScriptureVerse(
                            reference=verse.get("reference", ""),
                            text=verse.get("text", ""),
                            relevance=verse.get("relevance", 0.0),
                        )
                    )

            return ScriptureSearchResponse(
                verses=verses, query=request.query, total_results=len(verses)
            )

    except Exception as e:
        logger.error(f"Scripture search error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Chat/Conversation
@app.post("/ai/chat", response_model=ChatResponse, tags=["Conversation"])
async def chat(request: ChatRequest, token_data: dict = Depends(verify_token)):
    """Chat with the AI assistant"""
    try:
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "chat")

        # Track request
        with RequestTracker("chatbot", "conversation", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.CONVERSATION,
                "message": request.message,
                "user_id": request.user_id,
                "conversation_id": request.conversation_id,
                "context": request.context or {},
                "conversation_history": request.conversation_history or [],
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            # Extract response message
            message = "I'm here to help with your spiritual journey."
            if response and response.get("success", False):
                # Try to get the main response content
                message = response.get("response", message)

                # If we have agent-specific responses, try to get a better message
                if response.get("chatbot_response"):
                    message = response["chatbot_response"].get("response", message)
                elif response.get("scripture_search_response"):
                    # For scripture searches, create a helpful message
                    scripture_data = response["scripture_search_response"]
                    if scripture_data.get("verses"):
                        verses = scripture_data["verses"][:3]  # Show first 3 verses
                        message = f"I found these verses for you:\n\n"
                        for verse in verses:
                            message += f"• {verse.get('reference', 'Unknown')}: {verse.get('text', 'Text not available')}\n"
                    else:
                        message = "I searched for relevant verses but didn't find specific matches. Let me help you explore this topic further."

            return ChatResponse(
                message=message,
                conversation_id=request.conversation_id,
                timestamp=time.time(),
                suggested_actions=(
                    response.get("suggested_actions", []) if response else []
                ),
            )

    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# WebSocket for real-time chat
@app.websocket("/ai/chat/ws/{user_id}")
async def websocket_chat(websocket: WebSocket, user_id: str, token: str = None):
    """WebSocket endpoint for real-time chat"""
    try:
        # Verify token for WebSocket
        if token:
            token_data = await verify_websocket_token(token)
        else:
            await websocket.close(code=1008, reason="Missing authentication token")
            return

        # Accept connection
        await websocket_manager.connect(websocket, user_id)

        try:
            while True:
                # Receive message
                data = await websocket.receive_text()
                message_data = json.loads(data)

                # Rate limiting
                rate_info = await check_rate_limit(user_id, "chat")

                # Process message through orchestrator
                with RequestTracker("chatbot", "websocket_message", user_id):
                    orchestrator_request = {
                        "type": RequestType.CONVERSATION,
                        "message": message_data.get("message", ""),
                        "user_id": user_id,
                        "conversation_id": message_data.get("conversation_id"),
                        "context": message_data.get("context", {}),
                        "conversation_history": message_data.get(
                            "conversation_history", []
                        ),
                    }

                    response = await orchestrator.process_request(orchestrator_request)

                    # Send response back
                    response_message = {
                        "type": "response",
                        "message": (
                            response.get("response", "I'm here to help!")
                            if response
                            else "I'm here to help!"
                        ),
                        "timestamp": time.time(),
                        "suggested_actions": (
                            response.get("suggested_actions", []) if response else []
                        ),
                    }

                    await websocket.send_text(json.dumps(response_message))

        except WebSocketDisconnect:
            await websocket_manager.disconnect(user_id)

    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await websocket.close(code=1011, reason="Internal error")


# Devotional Generation
@app.post(
    "/ai/devotionals/generate",
    response_model=DevotionalResponse,
    tags=["Content Generation"],
)
async def generate_devotional(
    request: DevotionalRequest, token_data: dict = Depends(verify_token)
):
    """Generate a personalized devotional"""
    try:
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "devotional")

        # Track request
        with RequestTracker("devotional", "generation", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.DEVOTIONAL_CREATION,
                "topic": request.topic,
                "verses": request.verses,
                "user_preferences": request.user_preferences,
                "user_id": request.user_id,
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            # Extract devotional content
            devotional_data = (
                response.get("devotional_response", {}) if response else {}
            )

            return DevotionalResponse(
                title=devotional_data.get("title", "Daily Reflection"),
                content=devotional_data.get("content", "Seek God in all things."),
                scripture_references=devotional_data.get("scripture_references", []),
                prayer=devotional_data.get("prayer", ""),
                reflection_questions=devotional_data.get("reflection_questions", []),
                created_at=time.time(),
            )

    except Exception as e:
        logger.error(f"Devotional generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Personalized Devotional Endpoints
@app.get("/ai/personalized-devotions/today", tags=["Personalized Content"])
async def get_todays_personalized_devotional(length: str = "long", token_data: dict = Depends(verify_token)):
    """Get today's personalized devotional for authenticated user"""
    try:
        user_id = token_data.get("user_id") or token_data.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID not found in token")

        # Rate limiting
        rate_info = await check_rate_limit(str(user_id), "personalized_devotional")

        # Track request
        with RequestTracker("personalized_devotional", "today", str(user_id)):
            # Create personalized devotional request
            today = datetime.now().strftime("%Y-%m-%d")

            orchestrator_request = {
                "type": "PERSONALIZED_DEVOTIONAL_CREATION",
                "user_id": str(user_id),
                "date": today,
                "preferences": {
                    "length": length,
                    "include_sermon": False,
                    "reading_frequency": "daily",
                },
            }

            # Process with orchestrator
            response = await orchestrator.process_request(
                AgentRequest(
                    request_id=f"pd_{user_id}_{today}",
                    user_id=str(user_id),
                    data=orchestrator_request,
                )
            )

            if not response or not response.success:
                # Return a fallback devotional
                fallback_devotional = {
                    "title": "God's Presence in Your Day",
                    "anchor_verse": "The Lord your God is with you, the Mighty Warrior who saves. He will take great delight in you; in his love he will no longer rebuke you, but will rejoice over you with singing. - Zephaniah 3:17",
                    "daily_theme": "God's Constant Presence",
                    "scripture_references": [
                        "Zephaniah 3:17",
                        "Psalm 139:7-10",
                        "Matthew 28:20",
                    ],
                    "opening_prayer": "Heavenly Father, thank You for Your constant presence in my life.",
                    "devotional_text": f"Today, remember that God is with you in every moment. Just as a mighty warrior protects and defends, so God watches over you with love and care. Whatever challenges you face today, you don't face them alone. Take comfort in knowing that the Creator of the universe delights in you and rejoices over you. Let this truth anchor your day and give you confidence to walk forward in faith. Generated on {today}",
                    "reflection_questions": [
                        "How can I recognize God's presence in my daily activities today?",
                        "What situations in my life need the assurance of God's protection?",
                        "How does knowing God delights in me change my perspective?",
                    ],
                    "action_step": "Set three reminders throughout your day to pause and acknowledge God's presence with you.",
                    "prayer_points": [
                        "Thank God for His constant presence",
                        "Ask for awareness of His love throughout the day",
                        "Pray for peace in knowing you are not alone",
                    ],
                    "closing_prayer": "Lord, help me to walk confidently today, knowing You are with me. May I be a reflection of Your love to others. Amen.",
                    "next_suggested_reading": ["Psalm 23", "Romans 8:31-39"],
                }

                return {"devotional": fallback_devotional}

            # Extract personalized devotional content
            devotional_data = response.data.get("devotional_response", {})

            return {"devotional": devotional_data}

    except Exception as e:
        logger.error(f"Personalized devotional error: {e}")
        # Return fallback on error
        today = datetime.now().strftime("%Y-%m-%d")
        fallback_devotional = {
            "title": "Daily Strength in God's Word",
            "anchor_verse": "The Lord your God is with you, the Mighty Warrior who saves. - Zephaniah 3:17",
            "daily_theme": "God's Faithfulness",
            "scripture_references": ["Zephaniah 3:17"],
            "devotional_text": f"God is faithful and present with you today. Trust in His strength and guidance. Generated on {today}",
            "reflection_questions": ["How can I trust God more today?"],
            "prayer_points": ["Pray for trust in God's plan"],
            "action_step": "Read one scripture verse and meditate on it.",
        }
        return {"devotional": fallback_devotional}


@app.post("/ai/personalized-devotions/regenerate", tags=["Personalized Content"])
async def regenerate_personalized_devotional(
    request: Optional[PersonalizedDevotionalRequest] = None, 
    token_data: dict = Depends(verify_token)
):
    """Regenerate today's personalized devotional"""
    try:
        user_id = token_data.get("user_id") or token_data.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID not found in token")
        
        # Extract length from request or use default
        length = request.length if request else "long"
        
        # Rate limiting
        rate_info = await check_rate_limit(str(user_id), "personalized_devotional")
        
        # Track request
        with RequestTracker("personalized_devotional", "regenerate", str(user_id)):
            today = datetime.now().strftime("%Y-%m-%d")

            orchestrator_request = {
                "type": "PERSONALIZED_DEVOTIONAL_CREATION",
                "user_id": str(user_id),
                "date": today,
                "force_regenerate": True,
                "preferences": {
                    "length": length,
                    "include_sermon": False,
                    "reading_frequency": "daily",
                },
            }
            }

            # Process with orchestrator
            response = await orchestrator.process_request(
                AgentRequest(
                    request_id=f"pd_regen_{user_id}_{today}",
                    user_id=str(user_id),
                    data=orchestrator_request,
                )
            )

            if not response or not response.success:
                raise HTTPException(
                    status_code=500, detail="Failed to regenerate devotional"
                )

            # Extract personalized devotional content
            devotional_data = response.data.get("devotional_response", {})

            return {"devotional": devotional_data}

    except Exception as e:
        logger.error(f"Personalized devotional regeneration error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Prayer Generation
@app.post(
    "/ai/prayers/generate", response_model=PrayerResponse, tags=["Content Generation"]
)
async def generate_prayer(
    request: PrayerRequest, token_data: dict = Depends(verify_token)
):
    """Generate a personalized prayer"""
    try:
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "prayer")

        # Track request
        with RequestTracker("prayer", "generation", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.PRAYER_GENERATION,
                "prayer_type": request.prayer_type,
                "topic": request.topic,
                "verses": request.verses,
                "user_id": request.user_id,
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            # Extract prayer content
            prayer_data = response.get("prayer_response", {}) if response else {}

            return PrayerResponse(
                prayer_text=prayer_data.get(
                    "prayer_text", "Dear Lord, guide us in Your ways."
                ),
                prayer_type=request.prayer_type,
                scripture_references=prayer_data.get("scripture_references", []),
                themes=prayer_data.get("themes", []),
                created_at=time.time(),
            )

    except Exception as e:
        logger.error(f"Prayer generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Commentary Generation
@app.post(
    "/ai/commentary/generate",
    response_model=CommentaryResponse,
    tags=["Content Generation"],
)
async def generate_commentary(
    request: CommentaryRequest, token_data: dict = Depends(get_current_user)
):
    """Generate commentary for a Bible verse"""
    try:
        # Log incoming request for debugging (truncate to avoid huge logs)
        try:
            logger.info(
                "Incoming commentary request: %s",
                json.dumps(request.__dict__, default=str)[:2000],
            )
        except Exception:
            logger.debug("Failed to stringify incoming commentary request")
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "commentary")

        # Track request
        with RequestTracker("commentary", "generation", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.COMMENTARY,
                "query": request.verse_reference,  # Use verse_reference as the query so orchestrator can extract it
                "verse_reference": request.verse_reference,
                # Include raw verse_text when provided by the frontend so agents can use it
                "verse_text": getattr(request, "verse_text", None),
                "commentary_type": request.commentary_type,
                "user_id": request.user_id,
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            # Extract commentary content
            commentary_data = (
                response.get("commentary_response", {}) if response else {}
            )

            # Prefer explicit commentary_text, but fall back to other possible fields
            commentary_text = None
            if commentary_data:
                commentary_text = commentary_data.get(
                    "commentary_text"
                ) or commentary_data.get("response")

            if not commentary_text and response:
                # Some agents may return top-level 'response' or 'commentary'
                commentary_text = (
                    response.get("response")
                    or response.get("commentary")
                    or response.get("commentary_text")
                )

            if not commentary_text:
                # Log full orchestration response for debugging to understand why
                logger.info(
                    "No commentary_text produced by orchestrator; orchestration response: %s",
                    json.dumps(response or {}, indent=2)[:2000],
                )
                # Fallback: echo the verse reference so the client sees what was requested
                commentary_text = (
                    f"No commentary generated for: {request.verse_reference}"
                )

            # Convert cross_references from dictionaries to strings if needed
            cross_refs = commentary_data.get("cross_references", [])
            if cross_refs and isinstance(cross_refs[0], dict):
                # Convert from [{"reference": "Gen 1:27", "description": "..."}] to ["Gen 1:27"]
                cross_refs = [
                    ref.get("reference", str(ref)) for ref in cross_refs if ref
                ]

            return CommentaryResponse(
                verse_reference=request.verse_reference,
                commentary_text=commentary_text,
                commentary_type=request.commentary_type,
                key_themes=commentary_data.get("key_themes", []),
                cross_references=cross_refs,
                historical_context=commentary_data.get("historical_context", ""),
                practical_application=commentary_data.get("practical_application", ""),
                created_at=time.time(),
            )

    except Exception as e:
        logger.error(f"Commentary generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Study Guide Generation
@app.post(
    "/ai/study-guides/generate",
    response_model=StudyGuideResponse,
    tags=["Content Generation"],
)
async def generate_study_guide(
    request: StudyGuideRequest, token_data: dict = Depends(verify_token)
):
    """Generate a study guide"""
    try:
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "study_guide")

        # Track request
        with RequestTracker("study_guide", "generation", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.STUDY_GUIDE,
                "topic": request.topic,
                "difficulty_level": request.difficulty_level,
                "duration": request.duration,
                "user_id": request.user_id,
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            # Extract study guide content
            study_guide_data = (
                response.get("study_guide_response", {}) if response else {}
            )

            return StudyGuideResponse(
                title=study_guide_data.get("title", f"Study Guide: {request.topic}"),
                topic=request.topic,
                difficulty_level=request.difficulty_level,
                overview=study_guide_data.get("overview", ""),
                lessons=study_guide_data.get("lessons", []),
                scripture_readings=study_guide_data.get("scripture_readings", []),
                discussion_questions=study_guide_data.get("discussion_questions", []),
                additional_resources=study_guide_data.get("additional_resources", []),
                created_at=time.time(),
            )

    except Exception as e:
        logger.error(f"Study guide generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Multi-Agent Orchestration
@app.post(
    "/ai/orchestrate", response_model=OrchestrationResponse, tags=["Orchestration"]
)
async def orchestrate_request(
    request: OrchestrationRequest, token_data: dict = Depends(verify_token)
):
    """Process a request through multiple AI agents"""
    try:
        # Rate limiting
        rate_info = await check_rate_limit(request.user_id, "orchestrate")

        # Track request
        with RequestTracker("orchestrator", "multi_agent", request.user_id):
            # Create orchestrator request
            orchestrator_request = {
                "type": RequestType.MULTI_AGENT,
                "query": request.query,
                "user_id": request.user_id,
                "requested_agents": request.requested_agents,
                "context": request.context or {},
            }

            # Process through orchestrator
            response = await orchestrator.process_request(orchestrator_request)

            return OrchestrationResponse(
                query=request.query,
                agents_used=response.get("agents_used", []) if response else [],
                results=response.get("results", {}) if response else {},
                summary=(
                    response.get("summary", "Request processed successfully.")
                    if response
                    else "Request processed successfully."
                ),
                processing_time=(
                    response.get("processing_time", 0.0) if response else 0.0
                ),
                created_at=time.time(),
            )

    except Exception as e:
        logger.error(f"Orchestration error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Agent Status
@app.get("/ai/agents/status", tags=["System"])
async def get_agents_status(token_data: dict = Depends(verify_token)):
    """Get status of all AI agents"""
    try:
        if hasattr(orchestrator, "get_agent_status"):
            status = orchestrator.get_agent_status()
        else:
            status = {"status": "orchestrator_available", "agents": "loaded"}

        return {"agents_status": status}
    except Exception as e:
        logger.error(f"Agent status error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Metrics endpoint for monitoring
@app.get("/metrics", tags=["System"])
async def metrics():
    """Prometheus metrics endpoint"""
    try:
        return Response(monitor.get_metrics(), media_type="text/plain")
    except Exception as e:
        logger.error(f"Metrics error: {e}")
        return {"message": "Metrics not available", "error": str(e)}


# Token Monitoring Endpoints
@app.get("/ai/monitoring/token-usage", tags=["Monitoring"])
async def get_token_usage_summary(
    date: str = None, token_data: dict = Depends(verify_token)
):
    """Get token usage summary for a specific date or today"""
    try:
        summary = token_monitor.get_daily_summary(date)
        return {"success": True, "data": summary, "timestamp": time.time()}
    except Exception as e:
        logger.error(f"Token usage summary error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/optimization-report", tags=["Monitoring"])
async def get_optimization_report(token_data: dict = Depends(verify_token)):
    """Get token optimization effectiveness report"""
    try:
        report = token_monitor.get_optimization_report()
        return {"success": True, "data": report, "timestamp": time.time()}
    except Exception as e:
        logger.error(f"Optimization report error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/weekly-trend", tags=["Monitoring"])
async def get_weekly_trend(token_data: dict = Depends(verify_token)):
    """Get weekly token usage trend"""
    try:
        trend = token_monitor.get_weekly_trend()
        return {"success": True, "data": trend, "timestamp": time.time()}
    except Exception as e:
        logger.error(f"Weekly trend error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/user-stats/{user_id}", tags=["Monitoring"])
async def get_user_token_stats(user_id: str, token_data: dict = Depends(verify_token)):
    """Get token usage statistics for a specific user"""
    try:
        # Only allow users to view their own stats or admin access
        if token_data.get("user_id") != user_id and not token_data.get(
            "is_admin", False
        ):
            raise HTTPException(status_code=403, detail="Access denied")

        stats = token_monitor.get_user_summary(user_id)
        return {"success": True, "data": stats, "timestamp": time.time()}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"User token stats error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Token monitoring endpoints
@app.get("/ai/monitoring/tokens/summary", tags=["Monitoring"])
async def get_token_summary(date: str = None, token_data: dict = Depends(verify_token)):
    """Get daily token usage summary"""
    try:
        summary = token_monitor.get_daily_summary(date)
        return {"success": True, "data": summary, "timestamp": time.time()}
    except Exception as e:
        logger.error(f"Token summary error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/tokens/user/{user_id}", tags=["Monitoring"])
async def get_user_token_usage(user_id: str, token_data: dict = Depends(verify_token)):
    """Get token usage for specific user"""
    try:
        # Only allow users to view their own usage unless admin
        if token_data.get("user_id") != user_id and not token_data.get(
            "is_admin", False
        ):
            raise HTTPException(status_code=403, detail="Access denied")

        usage = token_monitor.get_user_summary(user_id)
        return {"success": True, "data": usage, "timestamp": time.time()}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"User token usage error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/tokens/trend", tags=["Monitoring"])
async def get_token_trend(token_data: dict = Depends(verify_token)):
    """Get weekly token usage trend"""
    try:
        # Check if user has admin access for system-wide trends
        if not token_data.get("is_admin", False):
            raise HTTPException(status_code=403, detail="Admin access required")

        trend = token_monitor.get_weekly_trend()
        return {"success": True, "data": trend, "timestamp": time.time()}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token trend error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/tokens/optimization", tags=["Monitoring"])
async def get_optimization_report(token_data: dict = Depends(verify_token)):
    """Get token optimization effectiveness report"""
    try:
        # Check if user has admin access for optimization reports
        if not token_data.get("is_admin", False):
            raise HTTPException(status_code=403, detail="Admin access required")

        report = token_monitor.get_optimization_report()
        return {"success": True, "data": report, "timestamp": time.time()}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Optimization report error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/monitoring/tokens/realtime", tags=["Monitoring"])
async def get_realtime_metrics(token_data: dict = Depends(verify_token)):
    """Get real-time token usage metrics"""
    try:
        metrics = token_monitor.get_realtime_metrics()
        return {"success": True, "data": metrics, "timestamp": time.time()}
    except Exception as e:
        logger.error(f"Realtime metrics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    port = int(os.environ.get("API_PORT", 8000))
    host = os.environ.get("API_HOST", "0.0.0.0")

    logger.info(f"Starting Comforter AI API on {host}:{port}")

    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=os.environ.get("ENVIRONMENT", "development") == "development",
        log_level="info",
    )
