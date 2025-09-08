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
from datetime import datetime, date, timezone, timedelta
from dateutil import parser
from typing import Dict, List, Any, Optional
import requests
import aiohttp
import httpx
from urllib.parse import urljoin
import urllib.parse

import jwt
from jwt import PyJWTError
import uvicorn
from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# APScheduler imports for daily devotional generation
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
import pytz

# Add parent directory for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import agents
from orchestratorAgent.orchestrator_agent import OrchestratorAgent, OrchestratorRequest
from chatbotAgent.chatbot_agent import ChatbotAgent
from devotionalCreatorAgent.devotional_creator_agent import DevotionalCreatorAgent
from publicDevotionalAgent.public_devotional_agent import PublicDevotionalAgent
from personalizedDevotionalAgent.personalized_devotional_agent import (
    PersonalizedDevotionalAgent,
)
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


# Startup event handler
@app.on_event("startup")
async def startup_event():
    """Initialize services on app startup"""
    logger.info("Starting up Orchestrator Service...")

    # Initialize the daily devotional scheduler
    await start_devotional_scheduler()

    # Check for missed devotionals and generate them
    await check_and_generate_missed_devotionals()

    logger.info("Orchestrator Service startup complete")


# Shutdown event handler
@app.on_event("shutdown")
async def shutdown_event():
    """Clean up services on app shutdown"""
    logger.info("Shutting down Orchestrator Service...")

    # Stop the scheduler
    if scheduler.running:
        scheduler.shutdown(wait=True)
        logger.info("Daily devotional scheduler stopped")

    logger.info("Orchestrator Service shutdown complete")


# Security scheme
security = HTTPBearer()

# Get backend URL from environment
BACKEND_URL = os.getenv("BACKEND_URL")

# Initialize the daily devotional scheduler
scheduler = AsyncIOScheduler()


# Daily devotional generation functions
async def generate_devotional_for_user(
    user_data: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    """
    Generate a personalized devotional for a specific user
    """
    try:
        user_id = user_data.get("id") or user_data.get("user_id")
        if not user_id:
            logger.error(f"No user ID found in user data: {user_data}")
            return None

        # Get user timezone or default to UTC
        user_timezone_str = user_data.get("timezone", "UTC")
        try:
            user_tz = pytz.timezone(user_timezone_str)
        except Exception as e:
            logger.warning(
                f"Invalid timezone {user_timezone_str} for user {user_id}, using UTC: {e}"
            )
            user_tz = pytz.UTC

        # Get today's date in user's timezone
        today_local = datetime.now(user_tz).date()

        # Check if we already generated a devotional for this user today
        existing_devotional = await check_existing_devotional(user_id, today_local)
        if existing_devotional:
            logger.info(
                f"Devotional already exists for user {user_id} on {today_local}"
            )
            return existing_devotional

        # Build personalized devotional request
        personalized_request = PersonalizedDevotionalRequest(
            user_id=str(user_id),
            user_preferences=user_data.get("preferences", {}),
            reading_habit=user_data.get("reading_habit", {}),
            chat_insights=user_data.get("chat_insights", {}),
            length="medium",  # Default length
            focus_theme=None,  # Let AI determine theme
            include_sermon=False,
            current_life_season=user_data.get("life_season"),
        )

        # Generate the devotional
        agent_request = AgentRequest(
            request_id=f"daily_{user_id}_{today_local}",
            user_id=str(user_id),
            query="Generate daily personalized devotional",
            metadata={
                "personalization": {
                    "user_preferences": user_data.get("preferences", {}),
                },
                "reading_habit": user_data.get("reading_habit", {}),
                "chat_insights": user_data.get("chat_insights", {}),
                "length": "medium",
                "include_sermon": False,
                "life_season": user_data.get("life_season"),
                "generated_by": "daily_scheduler",
                "local_date": today_local.isoformat(),
                "user_timezone": user_timezone_str,
            },
        )

        # Use PersonalizedDevotionalAgent to generate content
        personalized_agent = PersonalizedDevotionalAgent()
        response = await personalized_agent.process(agent_request)

        if response and response.content:
            devotional_content = (
                response.content if isinstance(response.content, dict) else {}
            )

            # Add YouTube video search based on the devotional theme
            try:
                # Choose the best query for video search: prefer daily_theme, then title, then fallback
                theme_query = (
                    devotional_content.get("daily_theme")
                    or devotional_content.get("title")
                    or personalized_request.theme
                    if "personalized_request" in locals()
                    else "daily devotion"
                )

                # Optional: restrict search to a specific Christian channel
                channel_id = os.getenv(
                    "YOUTUBE_CHANNEL_ID"
                )  # e.g., a trusted Christian channel

                logger.info(
                    f"Searching YouTube for devotional video with theme: {theme_query}"
                )
                video_info = await search_youtube_video(
                    theme_query, channel_id=channel_id
                )

                if video_info:
                    devotional_content["video"] = video_info
                    logger.info(f"Added video to devotional: {video_info['title']}")
                else:
                    logger.info("No suitable video found for devotional theme")

            except Exception as e:
                logger.error(f"Failed to attach video to devotional: {e}")
                # Continue without video - don't break the devotional generation

            # Save the devotional to backend (now includes video metadata)
            await save_devotional_to_backend(
                user_id, today_local, devotional_content, user_timezone_str
            )
            logger.info(
                f"Successfully generated and saved devotional for user {user_id}"
            )
            return devotional_content
        else:
            logger.error(f"Failed to generate devotional for user {user_id}")
            return None

    except Exception as e:
        logger.error(
            f"Error generating devotional for user {user_data.get('id', 'unknown')}: {e}"
        )
        return None


async def check_existing_devotional(
    user_id: str, local_date: date
) -> Optional[Dict[str, Any]]:
    """
    Check if a devotional already exists for this user and date
    """
    try:
        if not BACKEND_URL:
            logger.warning(
                "BACKEND_URL not configured, cannot check existing devotionals"
            )
            return None

        # Make request to backend to check for existing devotional
        async with aiohttp.ClientSession() as session:
            url = f"{BACKEND_URL}/api/personalized-devotionals/check"
            params = {"user_id": user_id, "date": local_date.isoformat()}
            async with session.get(url, params=params) as response:
                if response.status == 200:
                    data = await response.json()
                    return data.get("devotional") if data.get("exists") else None
                return None
    except Exception as e:
        logger.error(f"Error checking existing devotional for user {user_id}: {e}")
        return None


async def save_devotional_to_backend(
    user_id: str,
    local_date: date,
    devotional_content: Dict[str, Any],
    user_timezone: str,
) -> bool:
    """
    Save the generated devotional to the backend database
    Returns True if successful, False otherwise
    """
    try:
        if not BACKEND_URL:
            logger.warning("BACKEND_URL not configured, cannot save devotional")
            return False

        async with aiohttp.ClientSession() as session:
            url = f"{BACKEND_URL}/api/personalized-devotionals/save"
            payload = {
                "user_id": user_id,  # Backend expects snake_case
                "date": local_date.isoformat(),
                "title": devotional_content.get("title", "Daily Devotional"),
                "content": devotional_content.get(
                    "devotional_text",
                    devotional_content.get(
                        "content", devotional_content.get("text", "")
                    ),
                ),
                "anchor_verse": devotional_content.get("anchor_verse", ""),
                "daily_theme": devotional_content.get("daily_theme", ""),
                "action_step": devotional_content.get("action_step", ""),
                "reflection_question": (
                    # Handle both single string and list formats
                    devotional_content.get("reflection_question", "")
                    or (
                        devotional_content.get("reflection_questions", [""])[0]
                        if devotional_content.get("reflection_questions")
                        else ""
                    )
                ),
                "user_preferences": devotional_content.get("user_preferences", {}),
                "generation_timestamp": datetime.now(timezone.utc).isoformat(),
                # Video metadata if available
                "video": devotional_content.get("video", None),
            }

            logger.info(f"Sending devotional payload: {payload}")

            async with session.post(url, json=payload) as response:
                response_text = await response.text()
                if response.status == 201:
                    logger.info(f"Successfully saved devotional for user {user_id}")
                    return True
                else:
                    logger.error(
                        f"Failed to save devotional for user {user_id}: {response.status}"
                    )
                    logger.error(f"Backend response: {response_text}")
                    return False

    except Exception as e:
        logger.error(f"Error saving devotional for user {user_id}: {e}")
        return False


async def search_youtube_video(
    query: str, channel_id: Optional[str] = None
) -> Optional[Dict[str, str]]:
    """
    Search YouTube for a single relevant video for `query`.
    Returns { videoId, title, url, thumbnail } or None.
    Requires env var YOUTUBE_API_KEY. Optional YOUTUBE_CHANNEL_ID to restrict search.
    """
    api_key = os.getenv("YOUTUBE_API_KEY")
    if not api_key or not query:
        logger.warning(
            f"YouTube API key missing: {bool(api_key)}, or empty query: '{query}'"
        )
        return None

    # Create a shorter, more searchable query using AI
    short_query = await create_short_search_query_ai(query)
    logger.info(f"Original query: '{query}'")
    logger.info(f"AI-shortened query: '{short_query}'")

    params = {
        "part": "snippet",
        "q": short_query,
        "type": "video",
        "order": "relevance",
        "maxResults": 1,
        "key": api_key,
        "safeSearch": "strict",
        "videoDefinition": "any",
        "videoDuration": "medium",  # 4-20 minutes, good for devotional content
    }

    if channel_id:
        params["channelId"] = channel_id
        logger.info(f"Restricting search to channel: {channel_id}")

    url = "https://www.googleapis.com/youtube/v3/search"

    try:
        logger.info("Making YouTube API request...")
        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=10) as resp:
                logger.info(f"YouTube API response status: {resp.status}")
                if resp.status != 200:
                    text = await resp.text()
                    logger.error(f"YouTube API error {resp.status}: {text}")
                    return None

                data = await resp.json()
                items = data.get("items", [])
                logger.info(f"YouTube API returned {len(items)} items")

                if not items:
                    logger.info(f"No YouTube videos found for query: {short_query}")
                    return None

                item = items[0]
                vid_id = item.get("id", {}).get("videoId")
                snippet = item.get("snippet", {})

                if not vid_id:
                    logger.warning("Video ID not found in YouTube response")
                    return None

                title = snippet.get("title", "")
                thumbnails = snippet.get("thumbnails", {})

                # Get the best available thumbnail
                thumb_url = None
                for quality in ["high", "medium", "default"]:
                    if quality in thumbnails and thumbnails[quality].get("url"):
                        thumb_url = thumbnails[quality]["url"]
                        break

                # Get channel thumbnail for citation
                channel_id = snippet.get("channelId", "")
                channel_thumbnail = (
                    await get_channel_thumbnail(channel_id) if channel_id else None
                )

                result = {
                    "videoId": vid_id,
                    "title": title,
                    "url": f"https://www.youtube.com/watch?v={vid_id}",
                    "thumbnail": thumb_url,
                    "channelTitle": snippet.get("channelTitle", ""),
                    "channelThumbnail": channel_thumbnail,
                    "description": (
                        snippet.get("description", "")[:200] + "..."
                        if snippet.get("description")
                        else ""
                    ),
                }

                logger.info(f"Successfully found YouTube video: '{title}' ({vid_id})")
                return result

    except asyncio.TimeoutError:
        logger.error(f"YouTube search timeout for query: {short_query}")
        return None
    except Exception as e:
        logger.error(f"Error searching YouTube for '{short_query}': {e}")
        return None


async def get_channel_thumbnail(channel_id: str) -> Optional[str]:
    """
    Get the thumbnail/avatar for a YouTube channel
    """
    api_key = os.getenv("YOUTUBE_API_KEY")
    if not api_key or not channel_id:
        return None

    url = "https://www.googleapis.com/youtube/v3/channels"
    params = {
        "part": "snippet",
        "id": channel_id,
        "key": api_key,
    }

    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=5) as resp:
                if resp.status != 200:
                    logger.debug(f"Failed to get channel thumbnail: {resp.status}")
                    return None

                data = await resp.json()
                items = data.get("items", [])

                if not items:
                    return None

                thumbnails = items[0].get("snippet", {}).get("thumbnails", {})
                # Get the best available thumbnail
                for quality in ["high", "medium", "default"]:
                    if quality in thumbnails and thumbnails[quality].get("url"):
                        return thumbnails[quality]["url"]

                return None

    except Exception as e:
        logger.debug(f"Error fetching channel thumbnail: {e}")
        return None


async def create_short_search_query_ai(original_query: str, max_words: int = 3) -> str:
    """
    Uses OpenAI to dynamically shorten devotional themes into 3-word YouTube search queries.
    More intelligent than static keyword matching.
    """
    try:
        # Import OpenAI client (it should already be available in the orchestrator)
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        except ImportError:
            logger.warning("OpenAI not available, falling back to static method")
            return create_short_search_query_fallback(original_query)

        if not os.getenv("OPENAI_API_KEY"):
            logger.warning("OpenAI API key not found, falling back to static method")
            return create_short_search_query_fallback(original_query)

        prompt = f"""
        Summarize the following devotional theme into exactly {max_words} words for a YouTube search query:
        "{original_query}"
        
        Focus on the most essential spiritual concepts. Use only the core keywords that would find Christian devotional content.
        Examples:
        - "Finding daily spiritual nourishment in the midst of life's chaos" → "Spiritual Nourishment Daily"
        - "God's presence brings peace in uncertain times" → "God's Peace Uncertainty"
        - "Walking in faith through difficult seasons" → "Faith Through Trials"
        - "The power of prayer in times of need" → "Prayer Power Times"
        
        Return ONLY the {max_words} words, nothing else.
        """

        response = await client.chat.completions.create(
            model="gpt-4o-mini",  # Fast and cost-effective
            messages=[
                {
                    "role": "system",
                    "content": f"You create exactly {max_words}-word search phrases for Christian devotional videos. Be extremely concise and focus only on the core spiritual concept. Do not add 'devotional' or 'Christian' unless it's part of the core theme.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,  # Lower temperature for more consistent results
            max_tokens=15,  # Slightly more tokens for 3 words
        )

        shortened_query = response.choices[0].message.content.strip().strip("\"'")

        # Ensure we don't exceed the word count
        words = shortened_query.split()
        if len(words) > max_words:
            shortened_query = " ".join(words[:max_words])

        logger.info(f"AI shortened query: '{original_query}' → '{shortened_query}'")
        return shortened_query

    except Exception as e:
        logger.warning(
            f"Error using AI to shorten query, falling back to static method: {e}"
        )
        return create_short_search_query_fallback(original_query)


def create_short_search_query_fallback(original_query: str) -> str:
    """
    Fallback method for creating short search queries when AI is not available.
    """
    query_lower = original_query.lower()

    # Key spiritual terms to prioritize
    spiritual_keywords = [
        "faith",
        "prayer",
        "god",
        "jesus",
        "christ",
        "holy",
        "spirit",
        "devotional",
        "worship",
        "praise",
        "blessing",
        "grace",
        "mercy",
        "love",
        "peace",
        "joy",
        "hope",
        "strength",
        "comfort",
        "healing",
        "forgiveness",
        "salvation",
        "eternal",
        "heaven",
        "soul",
        "heart",
        "spiritual",
        "nourishment",
        "renewal",
        "refresh",
        "restore",
        "daily",
        "morning",
        "quiet",
        "time",
        "bible",
        "scripture",
        "trust",
        "surrender",
        "guidance",
        "wisdom",
        "purpose",
        "calling",
    ]

    # Find spiritual keywords in the query
    found_keywords = []
    for keyword in spiritual_keywords:
        if keyword in query_lower:
            found_keywords.append(keyword)
            if len(found_keywords) >= 3:  # Limit to 3 keywords max
                break

    # If we found spiritual keywords, use them
    if found_keywords:
        short_query = " ".join(found_keywords)
        # Add "christian" or "devotional" if not already present
        if "devotional" not in short_query and "christian" not in short_query:
            short_query += " devotional"
        return short_query

    # Fallback: Extract important words and create combinations
    important_words = []
    words = query_lower.replace(",", " ").replace(".", " ").split()

    # Skip common words


def transform_devotional_for_frontend(
    database_devotional: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Transform database devotional fields to match frontend interface expectations.

    Database schema uses:
    - content (main devotional text)
    - reflection_question (single string)

    Frontend expects:
    - devotional_text (main devotional text)
    - reflection_questions (array of strings)
    - scripture_references (array)
    - prayer_points (array)
    - next_suggested_reading (array)
    """
    try:
        transformed = database_devotional.copy()

        # Transform content -> devotional_text
        if "content" in transformed and "devotional_text" not in transformed:
            transformed["devotional_text"] = transformed["content"]
            # Remove the old field to avoid confusion
            del transformed["content"]

        # Transform reflection_question -> reflection_questions (array)
        if (
            "reflection_question" in transformed
            and "reflection_questions" not in transformed
        ):
            question = transformed["reflection_question"]
            if question:
                # If it's a single string, convert to array
                transformed["reflection_questions"] = (
                    [question] if isinstance(question, str) else question
                )
            else:
                transformed["reflection_questions"] = []
            # Remove the old field
            del transformed["reflection_question"]

        # Ensure required arrays exist even if empty
        array_fields = [
            "scripture_references",
            "prayer_points",
            "next_suggested_reading",
        ]
        for field in array_fields:
            if field not in transformed:
                transformed[field] = []

        logger.debug(
            f"Transformed devotional fields: content->devotional_text, reflection_question->reflection_questions"
        )
        return transformed

    except Exception as e:
        logger.warning(f"Error transforming devotional fields: {e}")
        # Return original data if transformation fails
        return database_devotional


async def get_users_for_devotional_generation() -> List[Dict[str, Any]]:
    """
    Get list of users who should receive daily devotionals
    """
    try:
        if not BACKEND_URL:
            logger.warning("BACKEND_URL not configured, cannot fetch users")
            return []

        async with aiohttp.ClientSession() as session:
            url = f"{BACKEND_URL}/api/personalized-devotionals/subscribers"
            async with session.get(url) as response:
                if response.status == 200:
                    data = await response.json()
                    return data.get("users", [])
                else:
                    logger.error(
                        f"Failed to fetch users for devotional generation: {response.status}"
                    )
                    return []
    except Exception as e:
        logger.error(f"Error fetching users for devotional generation: {e}")
        return []


async def daily_devotional_batch_job():
    """
    Main daily job to generate devotionals for all users
    """
    logger.info("Starting daily devotional batch generation...")

    try:
        # Get all users who should receive daily devotionals
        users = await get_users_for_devotional_generation()
        logger.info(f"Found {len(users)} users for devotional generation")

        if not users:
            logger.info("No users found for devotional generation")
            return

        # Limit concurrency to avoid overwhelming the AI service
        semaphore = asyncio.Semaphore(5)  # Process 5 users concurrently max

        async def process_user(user_data):
            async with semaphore:
                try:
                    result = await generate_devotional_for_user(user_data)
                    if result:
                        logger.info(
                            f"✅ Generated devotional for user {user_data.get('id')}"
                        )
                    else:
                        logger.warning(
                            f"❌ Failed to generate devotional for user {user_data.get('id')}"
                        )
                except Exception as e:
                    logger.error(f"❌ Error processing user {user_data.get('id')}: {e}")

        # Process all users concurrently with semaphore limit
        await asyncio.gather(
            *(process_user(user) for user in users), return_exceptions=True
        )

        logger.info(
            f"Completed daily devotional batch generation for {len(users)} users"
        )

    except Exception as e:
        logger.error(f"Error in daily devotional batch job: {e}")


async def start_devotional_scheduler():
    """
    Initialize and start the daily devotional scheduler
    """
    try:
        # Schedule to run daily at 6:00 AM UTC (users can be in different timezones)
        # This ensures devotionals are ready when users wake up
        trigger = CronTrigger(hour=6, minute=0, timezone=pytz.UTC)

        scheduler.add_job(
            daily_devotional_batch_job,
            trigger=trigger,
            id="daily_devotional_generation",
            replace_existing=True,
            max_instances=1,  # Prevent overlapping runs
            misfire_grace_time=300,  # 5 minutes grace period
        )

        scheduler.start()
        logger.info(
            "✅ Daily devotional scheduler started successfully (runs at 6:00 AM UTC daily)"
        )

    except Exception as e:
        logger.error(f"Failed to start devotional scheduler: {e}")


async def select_random_video():
    """
    Select a random video from the backend video service that hasn't been used in 6 months
    """
    try:
        backend_url = BACKEND_URL or "http://localhost:3000"
        video_url = f"{backend_url}/api/videos/select"

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(video_url, json={"monthsThreshold": 6})

            if response.status_code == 200:
                video_data = response.json()
                if video_data.get("success") and video_data.get("data"):
                    return video_data["data"]["s3Key"]
                else:
                    logger.warning("🎥 No available videos found for devotional")
                    return None
            else:
                logger.error(
                    f"❌ Failed to select video: {response.status_code} - {response.text}"
                )
                return None

    except Exception as e:
        logger.error(f"❌ Error selecting video: {e}")
        return None


async def check_and_generate_missed_devotionals():
    """
    Check for missed public devotionals from the last 7 days and generate them.
    This runs at startup to handle cases where the container was offline.
    """
    try:
        logger.info("🔍 Checking for missed public devotionals from the last 7 days...")

        backend_url = BACKEND_URL or "http://localhost:3000"
        today = datetime.now(timezone.utc).date()

        # Check the last 7 days for missing devotionals
        for days_back in range(7):
            check_date = today - timedelta(days=days_back)
            date_str = check_date.isoformat()

            try:
                # Check if devotional exists for this date
                check_url = f"{backend_url}/api/devotionals/public/exists/{date_str}"

                async with httpx.AsyncClient(timeout=30.0) as client:
                    check_response = await client.get(check_url)

                    if check_response.status_code == 200:
                        check_data = check_response.json()

                        if not check_data.get("exists", False):
                            logger.info(
                                f"📅 Missing public devotional for {date_str}, generating now..."
                            )

                            # Generate the missing devotional
                            await generate_public_devotional_for_date(date_str)
                        else:
                            logger.info(f"✅ Public devotional exists for {date_str}")
                    else:
                        logger.warning(
                            f"Failed to check devotional existence for {date_str}: {check_response.status_code}"
                        )

            except Exception as e:
                logger.error(f"Error checking devotional for {date_str}: {e}")
                continue

        logger.info("✅ Finished checking for missed devotionals")

    except Exception as e:
        logger.error(f"❌ Error in check_and_generate_missed_devotionals: {e}")


async def generate_public_devotional_for_date(date_str: str):
    """
    Generate a public devotional for a specific date (for missed devotionals)
    """
    try:
        logger.info(f"🙏 Generating public devotional for {date_str}")

        # Generate new public devotional
        public_agent = PublicDevotionalAgent()
        agent_request = AgentRequest(
            request_id=f"missed_public_devotional_{date_str}",
            user_id="system",
            query=f"Generate public devotional for {date_str}",
            metadata={
                "date": date_str,
                "generated_by": "startup_missed_check",
                "public": True,
                "backfill": True,
            },
        )

        logger.info(f"🤖 Generating public devotional content for {date_str}...")
        response = await public_agent.process(agent_request)

        if response and response.content:
            # Save to backend
            backend_url = BACKEND_URL or "http://localhost:3000"
            save_url = f"{backend_url}/api/devotionals/public"

            # Transform snake_case fields to camelCase for backend DTO
            def snake_to_camel(snake_str):
                components = snake_str.split("_")
                return components[0] + "".join(
                    word.capitalize() for word in components[1:]
                )

            def transform_devotional_for_backend(content):
                """Transform snake_case fields to camelCase for backend DTO"""
                transformed = {}

                field_mapping = {
                    "devotional_text": "devotionalText",
                    "anchor_verse": "anchorVerse",
                    "daily_theme": "dailyTheme",
                    "opening_prayer": "openingPrayer",
                    "closing_prayer": "closingPrayer",
                    "reflection_questions": "reflectionQuestions",
                    "action_step": "actionStep",
                    "scripture_references": "scriptureReferences",
                    "prayer_points": "prayerPoints",
                    "next_suggested_reading": "nextSuggestedReading",
                    "special_day": "specialDay",
                    "estimated_reading_time": "estimatedReadingTime",
                    "generation_timestamp": "generationTimestamp",
                }

                for key, value in content.items():
                    # Use mapping if exists, otherwise keep original key
                    new_key = field_mapping.get(key, key)
                    transformed[new_key] = value

                return transformed

            # Prepare the data for the backend API
            transformed_content = transform_devotional_for_backend(response.content)

            # Select a random video for this devotional
            video_s3_key = await select_random_video()
            if video_s3_key:
                transformed_content["videoS3Key"] = video_s3_key
                logger.info(f"🎥 Selected video for devotional: {video_s3_key}")

            save_data = {"date": date_str, **transformed_content}

            async with httpx.AsyncClient(timeout=30.0) as client:
                save_response = await client.post(save_url, json=save_data)

                if save_response.status_code in [200, 201]:
                    logger.info(
                        f"✅ Missed public devotional generated and saved for {date_str}"
                    )
                else:
                    logger.error(
                        f"❌ Failed to save missed public devotional for {date_str}: {save_response.status_code}"
                    )
                    logger.error(f"Response: {save_response.text}")
        else:
            logger.error(
                f"❌ Failed to generate public devotional content for {date_str}"
            )

    except Exception as e:
        logger.error(
            f"❌ Error generating missed public devotional for {date_str}: {e}"
        )


async def generate_daily_public_devotional():
    """
    Generate today's public devotional if it doesn't already exist
    """
    try:
        today_date = datetime.now(timezone.utc).date().isoformat()
        logger.info(f"🙏 Starting daily public devotional generation for {today_date}")

        # Check if public devotional already exists for today
        backend_url = BACKEND_URL or "http://localhost:3000"
        check_url = f"{backend_url}/api/devotionals/public/exists/{today_date}"

        async with httpx.AsyncClient(timeout=30.0) as client:
            check_response = await client.get(check_url)

            if check_response.status_code == 200:
                check_data = check_response.json()
                if check_data.get("exists", False):
                    logger.info(f"✅ Public devotional already exists for {today_date}")
                    return

        # Generate new public devotional
        public_agent = PublicDevotionalAgent()
        agent_request = AgentRequest(
            request_id=f"public_devotional_{today_date}",
            user_id="system",
            query="Generate today's public devotional",
            metadata={
                "date": today_date,
                "generated_by": "daily_scheduler",
                "public": True,
            },
        )

        logger.info("🤖 Generating public devotional content...")
        response = await public_agent.process(agent_request)

        if response and response.content:
            # Save to backend
            save_url = f"{backend_url}/api/devotionals/public"

            # Transform snake_case fields to camelCase for backend DTO
            def transform_devotional_for_backend(content):
                """Transform snake_case fields to camelCase for backend DTO"""
                transformed = {}

                field_mapping = {
                    "devotional_text": "devotionalText",
                    "anchor_verse": "anchorVerse",
                    "daily_theme": "dailyTheme",
                    "opening_prayer": "openingPrayer",
                    "closing_prayer": "closingPrayer",
                    "reflection_questions": "reflectionQuestions",
                    "action_step": "actionStep",
                    "scripture_references": "scriptureReferences",
                    "prayer_points": "prayerPoints",
                    "next_suggested_reading": "nextSuggestedReading",
                    "special_day": "specialDay",
                    "estimated_reading_time": "estimatedReadingTime",
                    "generation_timestamp": "generationTimestamp",
                }

                for key, value in content.items():
                    # Use mapping if exists, otherwise keep original key
                    new_key = field_mapping.get(key, key)
                    transformed[new_key] = value

                return transformed

            # Prepare the data for the backend API
            transformed_content = transform_devotional_for_backend(response.content)

            # Select a random video for this devotional
            video_s3_key = await select_random_video()
            if video_s3_key:
                transformed_content["videoS3Key"] = video_s3_key
                logger.info(f"🎥 Selected video for daily devotional: {video_s3_key}")

            save_data = {"date": today_date, **transformed_content}

            async with httpx.AsyncClient(timeout=30.0) as client:
                save_response = await client.post(save_url, json=save_data)

                if save_response.status_code in [200, 201]:
                    logger.info(
                        f"✅ Public devotional generated and saved for {today_date}"
                    )
                else:
                    logger.error(
                        f"❌ Failed to save public devotional: {save_response.status_code}"
                    )
                    logger.error(f"Response: {save_response.text}")
        else:
            logger.error("❌ Failed to generate public devotional content")

    except Exception as e:
        logger.error(f"❌ Error in daily public devotional generation: {e}")
        import traceback

        logger.error(traceback.format_exc())


async def start_devotional_scheduler():
    """
    Initialize and start the daily devotional scheduler
    """
    try:
        # Schedule personalized devotional generation at 6:00 AM UTC
        personal_trigger = CronTrigger(hour=6, minute=0, timezone=pytz.UTC)

        scheduler.add_job(
            daily_devotional_batch_job,
            trigger=personal_trigger,
            id="daily_devotional_generation",
            replace_existing=True,
            max_instances=1,
            misfire_grace_time=300,
        )

        # Schedule public devotional generation at 5:00 AM UTC (1 hour before personalized)
        public_trigger = CronTrigger(hour=5, minute=0, timezone=pytz.UTC)

        scheduler.add_job(
            generate_daily_public_devotional,
            trigger=public_trigger,
            id="public_devotional_generation",
            replace_existing=True,
            max_instances=1,
            misfire_grace_time=300,
        )

        scheduler.start()
        logger.info("✅ Daily devotional scheduler started successfully:")
        logger.info("  - Public devotionals: 5:00 AM UTC daily")
        logger.info("  - Personalized devotionals: 6:00 AM UTC daily")

    except Exception as e:
        logger.error(f"Failed to start devotional scheduler: {e}")


# Manual trigger endpoint for testing/admin use
async def manual_devotional_generation(user_id: Optional[str] = None):
    """
    Manually trigger devotional generation for testing
    """
    if user_id:
        # Generate for specific user
        users = await get_users_for_devotional_generation()
        user_data = next((u for u in users if str(u.get("id")) == str(user_id)), None)
        if user_data:
            return await generate_devotional_for_user(user_data)
        else:
            raise HTTPException(status_code=404, detail="User not found")
    else:
        # Generate for all users
        await daily_devotional_batch_job()
        return {"message": "Daily devotional generation completed"}


if not JWT_SECRET:
    logger.warning("JWT_SECRET not found, JWT verification will be skipped")

# Initialize agents
orchestrator = OrchestratorAgent()
chatbot = ChatbotAgent()
devotional_creator = DevotionalCreatorAgent()
personalized_devotional_agent = PersonalizedDevotionalAgent()
commentary_agent = CommentaryAgent()
prayer_assistant = PrayerAssistantAgent()
study_guide_agent = StudyGuideAgent()
user_profile_agent = UserProfileAgent()
scripture_search = ScriptureSearchAgent()
web_search = WebSearchAgent()

logger.info("All agents initialized successfully")

# === Request/Response Models ===


# === User Preferences Models ===


class UserPreferences(BaseModel):
    """Enhanced user preferences for AI personalization"""

    # Core spiritual preferences
    display_name: Optional[str] = None
    tradition: Optional[str] = None  # christian, catholic, protestant, orthodox, etc.
    scripture_version: Optional[str] = "ESV"
    communication_style: Optional[str] = "devotional"  # formal, conversational, gentle

    # Content preferences
    content_focus: Optional[List[str]] = Field(
        default_factory=list
    )  # encouragement, teaching, reflection, prayer, worship
    interests: Optional[List[str]] = Field(
        default_factory=list
    )  # scripture, devotionals, prayer, community, growth, comfort

    # Personalization settings
    use_name_in_ai: bool = True
    use_personalization: Optional[bool] = True

    # Language and accessibility
    language: Optional[str] = "en"
    font_size: Optional[str] = "medium"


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
    """Prayer generation request with enhanced preferences"""

    prompt: str = Field(..., description="Prayer prompt or request")
    tone: str = Field(
        "reverent", description="Prayer tone: reverent, conversational, liturgical"
    )
    length: str = Field("medium", description="Prayer length: short, medium, long")
    use_name: bool = Field(True, description="Use user's name in prayer")
    user_preferences: Optional[UserPreferences] = Field(
        None, description="Enhanced user preferences for personalization"
    )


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


class PersonalizedDevotionalRequest(BaseAIRequest):
    """Personalized devotional generation request with advanced user context"""

    theme: Optional[str] = Field(None, description="Optional theme for the devotional")
    length: str = Field(
        "medium", description="Devotional length: short, medium, long, extended"
    )
    include_sermon: bool = Field(False, description="Include sermon outline/content")
    reading_history: Optional[List[str]] = Field(
        None, description="Recent scripture readings"
    )
    recent_chat_topics: Optional[List[str]] = Field(
        None, description="Recent chat conversation topics"
    )
    prayer_requests: Optional[List[str]] = Field(
        None, description="Current prayer requests"
    )
    current_life_season: Optional[str] = Field(
        None, description="Current life circumstances or season"
    )
    preferred_themes: Optional[List[str]] = Field(
        None, description="Preferred devotional themes"
    )
    reading_frequency: str = Field(
        "daily", description="Reading frequency: daily, weekly, occasional"
    )
    last_devotional_date: Optional[str] = Field(
        None, description="Date of last personalized devotional"
    )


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

        # Make request to backend user API using Firebase UID endpoint
        backend_url = os.getenv("BACKEND_URL") or "http://backend:3000"
        url = f"{backend_url}/api/users/firebase/{user_id}"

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
                        spiritual_prefs = prefs_data.get("spiritualPreferences", {})
                        user_name = user_data.get(
                            "name", None
                        )  # Don't use "Friend" as default

                        return UserPreferences(
                            display_name=user_name,  # Use the user's name as display name
                            tradition=spiritual_prefs.get("tradition"),
                            scripture_version=spiritual_prefs.get(
                                "scriptureVersion", "ESV"
                            ),
                            communication_style=spiritual_prefs.get(
                                "communicationStyle", "devotional"
                            ),
                            content_focus=spiritual_prefs.get("contentFocus", []),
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

    if prefs.communication_style:
        style_guidance = {
            "devotional": "Use reflective, Scripture-anchored language with gentle pastoral tone.",
            "conversational": "Use warm, modern, relatable language as if talking to a close friend.",
            "liturgical": "Use more formal, structured language with reverent phrasing.",
            "encouraging": "Focus on hope, encouragement, and uplifting language.",
        }
        guidance = style_guidance.get(
            prefs.communication_style, "Use appropriate spiritual tone."
        )
        personalization_parts.append(
            f"Conversation style: {prefs.communication_style}. {guidance}"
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


async def validate_content_uniqueness(
    existing_devotional: Dict[str, Any], user_id: str
) -> float:
    """
    Validate content uniqueness and quality for existing devotional.
    Returns a quality score between 0.0 and 1.0
    - 0.0-0.3: Poor quality (very generic or repetitive)
    - 0.4-0.6: Fair quality (somewhat personalized)
    - 0.7-1.0: Good quality (well personalized and unique)
    """
    try:
        score = 0.0

        # Check 1: Content length and substance (0-0.2 points)
        content = existing_devotional.get("content", "")
        if len(content) > 500:  # Substantial content
            score += 0.1
        if len(content) > 1000:  # Rich content
            score += 0.1

        # Check 2: Personalization indicators (0-0.3 points)
        title = existing_devotional.get("title", "")
        daily_theme = existing_devotional.get("daily_theme", "")
        action_step = existing_devotional.get("action_step", "")

        # Look for generic patterns that indicate low personalization
        generic_phrases = [
            "dear friend",
            "beloved",
            "today we",
            "let us",
            "we can",
            "god wants",
            "the bible says",
            "scripture tells us",
        ]

        combined_text = f"{title} {daily_theme} {content} {action_step}".lower()
        generic_count = sum(1 for phrase in generic_phrases if phrase in combined_text)

        if generic_count < 2:  # Low generic language
            score += 0.15
        if generic_count == 0:  # Very personalized language
            score += 0.15

        # Check 3: Verse variety and relevance (0-0.2 points)
        anchor_verse = existing_devotional.get("anchor_verse", "")
        if anchor_verse and len(anchor_verse) > 20:  # Has substantial verse
            score += 0.1
            # Bonus for less common verses (not John 3:16, Jeremiah 29:11, etc.)
            common_verses = [
                "john 3:16",
                "jeremiah 29:11",
                "philippians 4:13",
                "romans 8:28",
            ]
            if not any(common in anchor_verse.lower() for common in common_verses):
                score += 0.1

        # Check 4: Specific and actionable guidance (0-0.2 points)
        if action_step and len(action_step) > 50:  # Substantial action step
            score += 0.1
        if (
            "today" in action_step.lower() or "this week" in action_step.lower()
        ):  # Time-specific
            score += 0.1

        # Check 5: Recent generation (0-0.1 points)
        generation_timestamp = existing_devotional.get("generation_timestamp")
        if generation_timestamp:
            try:
                from dateutil import parser

                gen_time = parser.parse(generation_timestamp)
                now = datetime.now(timezone.utc)
                hours_ago = (now - gen_time).total_seconds() / 3600

                if hours_ago < 24:  # Generated within last 24 hours
                    score += 0.1
            except ImportError:
                # Fallback if dateutil not available
                logger.warning("dateutil not available, skipping timestamp validation")
                score += 0.05  # Give some points for having a timestamp
            except Exception:
                # Any parsing errors
                score += 0.05

        # Cap the score at 1.0
        final_score = min(score, 1.0)

        logger.info(f"Content quality score for user {user_id}: {final_score:.2f}")
        logger.debug(
            f"Quality breakdown - Length: {len(content)}, Generic count: {generic_count}, Has verse: {bool(anchor_verse)}, Has action: {bool(action_step)}"
        )

        return final_score

    except Exception as e:
        logger.warning(f"Error validating content uniqueness: {e}")
        # On error, return medium score to allow some content reuse but encourage regeneration
        return 0.5


async def check_recent_content_similarity(
    user_id: str,
    new_devotional_data: Dict[str, Any],
    auth_header: str,
    exclude_today: bool = False,
) -> float:
    """
    Check similarity with recent devotionals to ensure variety across 6 months.
    Returns similarity score (0.0 = completely different, 1.0 = very similar)

    Args:
        user_id: User identifier
        new_devotional_data: Content to compare against recent devotionals (up to 180 days)
        auth_header: Authorization header for API calls
        exclude_today: If True, excludes today's devotional from comparison (useful when checking existing content)
    """
    try:
        backend_url = os.getenv("BACKEND_URL", "http://localhost:3000")

        # Get last 6 months of devotionals for comparison (180 days for true uniqueness)
        end_date = datetime.now().strftime("%Y-%m-%d")
        start_date = (datetime.now() - timedelta(days=180)).strftime("%Y-%m-%d")
        today_date = datetime.now().strftime("%Y-%m-%d")

        headers = {"Authorization": auth_header} if auth_header else {}

        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{backend_url}/api/personalized-devotionals/history/{user_id}",
                params={
                    "limit": 200,
                    "offset": 0,
                },  # Increased limit for 6 months of data
                headers=headers,
                timeout=30.0,
            )

            if response.status_code != 200:
                return 0.0  # Assume no similarity if can't fetch history

            data = response.json()
            recent_devotionals = data.get("devotionals", [])

            if not recent_devotionals:
                return 0.0  # No history, no similarity

            # Filter out today's devotional if requested (to avoid self-comparison)
            if exclude_today:
                recent_devotionals = [
                    d for d in recent_devotionals if d.get("date") != today_date
                ]

            if not recent_devotionals:
                return 0.0  # No other days to compare against

            # Calculate similarity with each recent devotional
            max_similarity = 0.0
            new_title = new_devotional_data.get("title", "").lower()
            new_theme = new_devotional_data.get("daily_theme", "").lower()
            new_verse = new_devotional_data.get("anchor_verse", "").lower()

            for recent in recent_devotionals:
                similarity_score = 0.0

                # Compare titles (0-0.4 points)
                recent_title = recent.get("title", "").lower()
                if recent_title and new_title:
                    title_words = set(new_title.split())
                    recent_title_words = set(recent_title.split())
                    if title_words and recent_title_words:
                        title_overlap = len(
                            title_words.intersection(recent_title_words)
                        ) / len(title_words.union(recent_title_words))
                        similarity_score += title_overlap * 0.4

                # Compare themes (0-0.4 points)
                recent_theme = recent.get("daily_theme", "").lower()
                if recent_theme and new_theme:
                    theme_words = set(new_theme.split())
                    recent_theme_words = set(recent_theme.split())
                    if theme_words and recent_theme_words:
                        theme_overlap = len(
                            theme_words.intersection(recent_theme_words)
                        ) / len(theme_words.union(recent_theme_words))
                        similarity_score += theme_overlap * 0.4

                # Compare verses (0-0.2 points)
                recent_verse = recent.get("anchor_verse", "").lower()
                if recent_verse and new_verse:
                    if recent_verse == new_verse:
                        similarity_score += 0.2
                    elif any(
                        word in recent_verse for word in new_verse.split()[:2]
                    ):  # Same book/chapter
                        similarity_score += 0.1

                max_similarity = max(max_similarity, similarity_score)

            logger.info(
                f"Content similarity check for user {user_id}: max similarity = {max_similarity:.2f} (analyzed last 6 months)"
            )
            return max_similarity

    except Exception as e:
        logger.warning(f"Error checking content similarity: {e}")
        return 0.0  # Assume no similarity on error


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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        # Load user preferences (forward incoming Authorization header)
        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build enhanced spiritual context for chat
        chat_guidance = []

        if (
            hasattr(prefs, "tradition")
            and prefs.tradition
            and prefs.tradition != "none"
        ):
            tradition_guidance = {
                "christian": "Respond from a biblical foundation and Christian worldview",
                "catholic": "Include Catholic spiritual perspectives and teachings when appropriate",
                "protestant": "Emphasize Protestant theological perspectives and Scripture-centered responses",
                "orthodox": "Draw from Orthodox spiritual tradition and contemplative wisdom",
                "nondenominational": "Focus on general Christian faith without specific denominational emphasis",
                "spiritual": "Provide spiritual guidance without specific religious framework, emphasizing universal spiritual principles",
            }
            if prefs.tradition in tradition_guidance:
                chat_guidance.append(tradition_guidance[prefs.tradition])

        if hasattr(prefs, "communication_style") and prefs.communication_style:
            style_guidance = {
                "formal": "Use respectful, traditional spiritual language",
                "conversational": "Communicate in a friendly, accessible, conversational manner",
                "gentle": "Use gentle, nurturing language that provides comfort and understanding",
            }
            if prefs.communication_style in style_guidance:
                chat_guidance.append(style_guidance[prefs.communication_style])

        if hasattr(prefs, "content_focus") and prefs.content_focus:
            focus_guidance = {
                "scripture": "Incorporate relevant Scripture and biblical insights when appropriate",
                "devotionals": "Provide devotional insights and spiritual applications",
                "prayer": "Include prayer suggestions and contemplative elements when relevant",
                "community": "Highlight community support and fellowship when appropriate",
                "growth": "Emphasize spiritual development and growth opportunities",
                "comfort": "Focus on providing comfort, peace, and healing in responses",
            }

            # Handle multiple content focus areas
            for focus in (
                prefs.content_focus
                if isinstance(prefs.content_focus, list)
                else [prefs.content_focus]
            ):
                if focus in focus_guidance:
                    chat_guidance.append(focus_guidance[focus])

        # Build personalized prompt with spiritual guidance
        base_prompt = f"The user said: '{request.message}'. Provide a thoughtful, spiritual response that offers comfort, guidance, or insight as appropriate."

        # Add spiritual guidance to the prompt if available
        if chat_guidance:
            guidance_text = " ".join(chat_guidance)
            base_prompt += f" {guidance_text}"

        personalized_prompt = build_personalized_prompt(
            base_prompt, prefs, request.use_name
        )

        # Create agent request with enhanced personalization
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
                    "communication_style": getattr(prefs, "communication_style", None),
                    "content_focus": getattr(prefs, "content_focus", None),
                    "scripture_version": prefs.scripture_version,
                },
                "spiritual_guidance": chat_guidance,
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
                    "communication_style": getattr(prefs, "communication_style", None),
                    "content_focus": getattr(prefs, "content_focus", None),
                    "scripture_version": prefs.scripture_version,
                    "used_name": request.use_name
                    and prefs.use_name_in_ai
                    and bool(prefs.display_name),
                },
                "spiritual_guidance": chat_guidance,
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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build enhanced personalized context with spiritual preferences
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.communication_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        # Build spiritual guidance for devotionals
        devotional_guidance = []

        if context["tradition"] and context["tradition"] != "none":
            tradition_guidance = {
                "christian": "Ground devotional in biblical foundation and Christian teachings",
                "catholic": "Include Catholic spiritual traditions and contemplative practices",
                "protestant": "Emphasize Protestant theological perspectives and Scripture-centered reflection",
                "orthodox": "Draw from Orthodox spiritual tradition and contemplative practices",
                "nondenominational": "Focus on general Christian faith without specific denominational emphasis",
                "spiritual": "Provide spiritual guidance without specific religious framework, emphasizing universal spiritual principles",
            }
            if context["tradition"] in tradition_guidance:
                devotional_guidance.append(tradition_guidance[context["tradition"]])

        if context["conversation_style"]:
            style_guidance = {
                "formal": "Use reverent, traditional devotional language",
                "conversational": "Write in accessible, personal devotional style",
                "gentle": "Use gentle, nurturing language that provides comfort and peace",
            }
            if context["conversation_style"] in style_guidance:
                devotional_guidance.append(
                    style_guidance[context["conversation_style"]]
                )

        if context["content_focus"]:
            focus_guidance = {
                "scripture": "Provide deep scriptural meditation and reflection",
                "devotionals": "Include rich devotional applications and spiritual insights",
                "prayer": "Incorporate contemplative prayer elements and meditation prompts",
                "community": "Highlight community and fellowship applications",
                "growth": "Emphasize spiritual development and maturity themes",
                "comfort": "Focus on comfort, healing, and peace-bringing devotional elements",
            }

            # Handle multiple content focus areas
            for focus in (
                context["content_focus"]
                if isinstance(context["content_focus"], list)
                else [context["content_focus"]]
            ):
                if focus in focus_guidance:
                    devotional_guidance.append(focus_guidance[focus])

        # Add guidance to metadata
        if devotional_guidance:
            context["devotional_guidance"] = devotional_guidance

        agent_request = AgentRequest(
            request_id=f"devotional_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.theme or "Daily devotional",
            metadata={
                "verse_reference": request.verse_reference,
                "length": request.length,
                "personalization": context,
                "scripture_version": context["scripture_version"],
                "spiritual_guidance": context.get("devotional_guidance", []),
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


@app.post("/ai/personalized-devotions/generate")
async def generate_personalized_devotional(
    request: PersonalizedDevotionalRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate personalized devotional with user context and preferences"""
    try:
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build enhanced context with user preferences
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "communication_style": prefs.communication_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        # Build reading habit context
        reading_habit = {
            "frequency": request.reading_frequency,
            "recent_readings": request.reading_history or [],
            "last_devotional": request.last_devotional_date,
        }

        # Build chat insights context
        chat_insights = {
            "recent_topics": request.recent_chat_topics or [],
            "prayer_requests": request.prayer_requests or [],
            "spiritual_concerns": [],  # Could be extracted from chat analysis
            "growth_areas": request.preferred_themes or [],
        }

        # Create agent request with comprehensive metadata
        agent_request = AgentRequest(
            request_id=f"personalized_devotional_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.theme or "Daily personalized devotional",
            metadata={
                "personalization": context,
                "reading_habit": reading_habit,
                "chat_insights": chat_insights,
                "length": request.length,
                "theme": request.theme,
                "include_sermon": request.include_sermon,
                "life_season": request.current_life_season,
                "preferred_themes": request.preferred_themes or [],
                "scripture_version": context["scripture_version"],
            },
        )

        response = await personalized_devotional_agent.process_request(agent_request)

        # Parse the response content
        devotional_data = response.content if isinstance(response.content, dict) else {}

        # Check for content similarity with recent devotionals (6 months) to ensure long-term variety
        try:
            similarity_score = await check_recent_content_similarity(
                user_id, devotional_data, http_request.headers.get("Authorization")
            )

            # If content is too similar to recent devotionals (>0.7), try once more with variation
            if similarity_score > 0.7:
                logger.info(
                    f"Generated content too similar to content from last 6 months (similarity: {similarity_score:.2f}), trying again with variation"
                )

                # Modify the request to encourage variety
                varied_request = agent_request
                varied_request.metadata["theme"] = (
                    f"Fresh perspective on {request.theme or 'daily faith'}"
                )
                varied_request.metadata["avoid_repetition"] = True
                varied_request.query = f"Unique devotional different from recent themes"

                # Try again
                response = await personalized_devotional_agent.process_request(
                    varied_request
                )
                devotional_data = (
                    response.content if isinstance(response.content, dict) else {}
                )

                # Check similarity again
                new_similarity = await check_recent_content_similarity(
                    user_id, devotional_data, http_request.headers.get("Authorization")
                )

                logger.info(
                    f"Regenerated devotional similarity score: {new_similarity:.2f}"
                )

        except Exception as e:
            logger.warning(f"Error during similarity check: {e}")
            # Continue with original content if similarity check fails

        # Add YouTube video search based on the devotional theme
        try:
            # Choose the best query for video search: prefer daily_theme, then title, then request theme
            theme_query = (
                devotional_data.get("daily_theme")
                or devotional_data.get("title")
                or request.theme
                or "daily devotion"
            )

            # Optional: restrict search to a specific Christian channel
            channel_id = os.getenv("YOUTUBE_CHANNEL_ID")

            logger.info(
                f"Searching YouTube for devotional video with theme: {theme_query}"
            )
            video_info = await search_youtube_video(theme_query, channel_id=channel_id)

            if video_info:
                devotional_data["video"] = video_info
                logger.info(f"Added video to devotional: {video_info['title']}")
            else:
                logger.debug("No suitable video found for devotional theme")

        except Exception as e:
            logger.warning(f"Failed to attach video to devotional: {e}")
            # Continue without video - don't break the devotional generation

        # Save the devotional to backend database
        try:
            # Get user timezone for proper date calculation
            user_timezone_str = getattr(prefs, "timezone", "UTC") or "UTC"
            try:
                user_tz = pytz.timezone(user_timezone_str)
            except Exception as e:
                logger.warning(
                    f"Invalid timezone {user_timezone_str} for user {user_id}, using UTC: {e}"
                )
                user_tz = pytz.UTC

            # Use user's local date, not server date
            today_date = datetime.now(user_tz).date()

            save_success = await save_devotional_to_backend(
                user_id, today_date, devotional_data, user_timezone_str
            )
            if save_success:
                logger.info(
                    f"✅ Devotional saved successfully for user {user_id} on {today_date} ({user_timezone_str})"
                )
            else:
                logger.warning(
                    f"⚠️ Devotional generated but not saved for user {user_id}"
                )
        except Exception as e:
            logger.error(f"Failed to save devotional to database: {e}")
            # Continue without saving - don't break the response

        # Transform the devotional data for frontend compatibility
        transformed_devotional_data = transform_devotional_for_frontend(devotional_data)

        return {
            "devotional": transformed_devotional_data,
            "ai_meta": {
                "used_prefs": context,
                "reading_context": reading_habit,
                "chat_context": chat_insights,
                "agent": "personalized_devotional",
                "timestamp": datetime.utcnow().isoformat(),
                "personalization_applied": True,
                "includes_sermon": request.include_sermon,
            },
        }

    except Exception as e:
        logger.error(f"Error in generate_personalized_devotional: {e}")
        raise HTTPException(status_code=500, detail=str(e))


async def generate_personalized_devotional_force_new(
    request: PersonalizedDevotionalRequest,
    http_request: Request,
    user_info: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Generate a completely new personalized devotional, bypassing all existing content checks.
    This function is specifically for regeneration requests where we want fresh content.
    """
    try:
        user_id = user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        logger.info(
            f"🔄 Force generating new devotional for user {user_id} (bypassing existing content)"
        )

        # Build enhanced context with user preferences
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "communication_style": prefs.communication_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        # Build reading habit context
        reading_habit = {
            "frequency": request.reading_frequency,
            "recent_readings": request.reading_history or [],
            "last_devotional": request.last_devotional_date,
        }

        # Build chat insights context
        chat_insights = {
            "recent_topics": request.recent_chat_topics or [],
            "prayer_requests": request.prayer_requests or [],
            "spiritual_concerns": [],
            "growth_areas": request.preferred_themes or [],
        }

        # Create agent request with comprehensive metadata + variation markers
        agent_request = AgentRequest(
            request_id=f"force_new_devotional_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=f"Generate completely fresh and unique devotional: {request.theme or 'Daily spiritual growth'}",
            metadata={
                "personalization": context,
                "reading_habit": reading_habit,
                "chat_insights": chat_insights,
                "length": request.length,
                "theme": request.theme,
                "include_sermon": request.include_sermon,
                "life_season": request.current_life_season,
                "preferred_themes": request.preferred_themes or [],
                "scripture_version": context["scripture_version"],
                "force_regeneration": True,  # Flag to ensure new content
                "variation_seed": datetime.now().microsecond,  # Add randomness
            },
        )

        # Generate NEW content (skip all existing checks)
        response = await personalized_devotional_agent.process_request(agent_request)
        devotional_data = response.content if isinstance(response.content, dict) else {}

        # Add YouTube video search based on the NEW devotional theme
        try:
            theme_query = (
                devotional_data.get("daily_theme")
                or devotional_data.get("title")
                or request.theme
                or "daily spiritual growth"
            )

            channel_id = os.getenv("YOUTUBE_CHANNEL_ID")
            logger.info(
                f"Searching YouTube for regenerated devotional video: {theme_query}"
            )

            video_info = await search_youtube_video(theme_query, channel_id=channel_id)
            if video_info:
                devotional_data["video"] = video_info
                logger.info(
                    f"Added video to regenerated devotional: {video_info['title']}"
                )

        except Exception as e:
            logger.warning(f"Failed to attach video to regenerated devotional: {e}")

        # Save the NEW devotional to backend (this will overwrite existing one)
        try:
            user_timezone_str = getattr(prefs, "timezone", "UTC") or "UTC"
            try:
                user_tz = pytz.timezone(user_timezone_str)
            except Exception as e:
                user_tz = pytz.UTC

            today_date = datetime.now(user_tz).date()

            save_success = await save_devotional_to_backend(
                user_id, today_date, devotional_data, user_timezone_str
            )
            if save_success:
                logger.info(
                    f"✅ NEW devotional saved successfully for user {user_id} on {today_date}"
                )
            else:
                logger.warning(
                    f"⚠️ NEW devotional generated but not saved for user {user_id}"
                )
        except Exception as e:
            logger.error(f"Failed to save NEW devotional to database: {e}")

        # Transform the devotional data for frontend compatibility
        transformed_devotional_data = transform_devotional_for_frontend(devotional_data)

        return {
            "devotional": transformed_devotional_data,
            "ai_meta": {
                "used_prefs": context,
                "reading_context": reading_habit,
                "chat_context": chat_insights,
                "agent": "personalized_devotional",
                "timestamp": datetime.utcnow().isoformat(),
                "personalization_applied": True,
                "includes_sermon": request.include_sermon,
                "force_regenerated": True,  # Flag to indicate this was forced regeneration
            },
        }

    except Exception as e:
        logger.error(f"Error in generate_personalized_devotional_force_new: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ai/personalized-devotions/today")
async def get_today_personalized_devotional(
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Get today's personalized devotional for the user"""
    try:
        user_id = user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")

        # Get user timezone from preferences (critical for proper daily generation)
        prefs = await load_user_preferences(user_id, auth_header)
        user_timezone_str = getattr(prefs, "timezone", "UTC") or "UTC"

        try:
            user_tz = pytz.timezone(user_timezone_str)
        except Exception as e:
            logger.warning(
                f"Invalid timezone {user_timezone_str} for user {user_id}, using UTC: {e}"
            )
            user_tz = pytz.UTC

        # Get today's date in user's timezone (not server timezone!)
        today_date = datetime.now(user_tz).strftime("%Y-%m-%d")
        logger.info(
            f"Checking for devotional on {today_date} in timezone {user_timezone_str} for user {user_id}"
        )

        backend_url = os.getenv("BACKEND_URL", "http://localhost:3000")

        try:
            # Check for existing devotional
            check_url = f"{backend_url}/api/personalized-devotionals/check"
            headers = {"Authorization": auth_header} if auth_header else {}

            async with httpx.AsyncClient() as client:
                check_response = await client.get(
                    check_url,
                    params={"user_id": user_id, "date": today_date},
                    headers=headers,
                    timeout=30.0,
                )

                if check_response.status_code == 200:
                    check_data = check_response.json()

                    # If devotional exists, validate content uniqueness AND similarity
                    if check_data.get("exists") and check_data.get("devotional"):
                        existing_devotional = check_data["devotional"]

                        # Check if the existing devotional is the hardcoded fallback
                        is_fallback = "Zephaniah 3:17" in existing_devotional.get(
                            "anchor_verse", ""
                        ) and (
                            "God's Faithful Presence"
                            in existing_devotional.get("title", "")
                            or "Walking in God's Unwavering Faithfulness"
                            in existing_devotional.get("title", "")
                        )

                        if is_fallback:
                            logger.info(
                                f"Found fallback devotional for user {user_id}, generating fresh content"
                            )
                        else:
                            # Check content quality and uniqueness only if it's not a fallback
                            content_quality_score = await validate_content_uniqueness(
                                existing_devotional, user_id
                            )

                            # CRITICAL: Also check similarity with 6 months of devotionals to ensure long-term uniqueness
                            similarity_score = await check_recent_content_similarity(
                                user_id,
                                existing_devotional,
                                auth_header,
                                exclude_today=True,
                            )

                            # If content quality is acceptable AND unique enough, return existing
                            if content_quality_score >= 0.7 and similarity_score < 0.8:
                                logger.info(
                                    f"Found high-quality, unique existing devotional for user {user_id} on {today_date} (quality: {content_quality_score:.2f}, similarity: {similarity_score:.2f})"
                                )

                                # Transform database fields to match frontend interface
                                transformed_devotional = (
                                    transform_devotional_for_frontend(
                                        existing_devotional
                                    )
                                )

                                return {
                                    "success": True,
                                    "devotional": transformed_devotional,
                                    "message": "Retrieved today's devotional",
                                    "content_quality_score": content_quality_score,
                                    "similarity_score": similarity_score,
                                }
                            elif similarity_score >= 0.8:
                                logger.info(
                                    f"Existing devotional too similar to content from last 6 months (similarity: {similarity_score:.2f}), generating fresh content for variety"
                                )
                            else:
                                logger.info(
                                    f"Existing devotional quality insufficient (score: {content_quality_score:.2f}), generating fresh content for premium experience"
                                )

        except Exception as db_check_error:
            logger.warning(
                f"Failed to check database for existing devotional: {db_check_error}"
            )
            # Continue to generate new devotional if database check fails

        # If no existing devotional found, generate a new one
        logger.info(
            f"No existing devotional found for user {user_id} on {today_date}, generating new one"
        )

        prefs = await load_user_preferences(user_id, auth_header)

        # Create a default request for today's devotional
        today_request = PersonalizedDevotionalRequest(
            user_id=user_id,
            theme="Daily spiritual nourishment",
            length="medium",
            include_sermon=False,
        )

        # Use the generate endpoint logic
        return await generate_personalized_devotional(
            today_request, http_request, user_info
        )

    except Exception as e:
        logger.error(f"Error getting today's devotional: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/personalized-devotions/regenerate")
async def regenerate_todays_devotional(
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Force regenerate today's personalized devotional (premium feature)"""
    try:
        user_id = user_info.get("id")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        # TODO: Add premium user check here
        # For now, allow all authenticated users to regenerate

        logger.info(f"Force regenerating devotional for premium user {user_id}")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Create a request with variation to ensure different content
        current_hour = datetime.now().hour
        theme_variations = [
            "Fresh daily spiritual insight",
            "New perspective on faith",
            "Daily spiritual growth focus",
            "Fresh spiritual reflection",
            "Renewed daily inspiration",
        ]

        today_request = PersonalizedDevotionalRequest(
            user_id=user_id,
            theme=theme_variations[current_hour % len(theme_variations)],
            length="medium",
            include_sermon=False,
            # Add timestamp to ensure uniqueness
            last_devotional_date=datetime.now().isoformat(),
        )

        # Generate fresh devotional (bypass existing content checks for true regeneration)
        result = await generate_personalized_devotional_force_new(
            today_request, http_request, user_info
        )

        # Add regeneration flag to response
        if isinstance(result, dict):
            result["regenerated"] = True
            result["message"] = "Generated fresh devotional content"

        return result

    except Exception as e:
        logger.error(f"Error regenerating devotional: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/sermons/generate")
async def generate_sermon(
    request: PersonalizedDevotionalRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate sermon content based on devotional theme or custom request"""
    try:
        # Force sermon generation
        request.include_sermon = True
        request.length = "extended"  # Sermons typically need more content

        # Use the personalized devotional generator with sermon enabled
        result = await generate_personalized_devotional(
            request, http_request, user_info
        )

        # Extract and focus on sermon content
        devotional_data = result.get("devotional", {})
        sermon_content = {
            "title": devotional_data.get("title", "Untitled Sermon"),
            "scripture_references": devotional_data.get("scripture_references", []),
            "sermon_outline": devotional_data.get("sermon_outline", ""),
            "sermon_full_text": devotional_data.get("sermon_full_text", ""),
            "key_points": devotional_data.get("key_points", []),
            "applications": devotional_data.get("applications", []),
        }

        return {
            "sermon": sermon_content,
            "ai_meta": result.get("ai_meta", {}),
        }

    except Exception as e:
        logger.error(f"Error in generate_sermon: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/commentary/generate")
async def generate_commentary(
    request: CommentaryRequest,
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Generate commentary with personalization"""
    try:
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build enhanced personalized context with spiritual preferences
        context = {
            "display_name": prefs.display_name,
            "tradition": getattr(prefs, "tradition", None),
            "scripture_version": prefs.scripture_version,
            "communication_style": getattr(prefs, "communication_style", None),
            "content_focus": getattr(prefs, "content_focus", None),
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": getattr(prefs, "language", "english"),
        }

        # Build denominational and stylistic guidance for commentary
        commentary_guidance = []

        if context["tradition"] and context["tradition"] != "none":
            tradition_guidance = {
                "christian": "Emphasize biblical foundation and Christian teachings",
                "catholic": "Include Catholic Church teachings and magisterial insights",
                "protestant": "Emphasize Protestant theological perspectives and Scripture alone",
                "orthodox": "Draw from Orthodox theological tradition and patristic wisdom",
                "nondenominational": "Focus on general Christian faith without specific denominational emphasis",
                "spiritual": "Provide spiritual guidance without specific religious framework, emphasizing universal spiritual principles",
            }
            if context["tradition"] in tradition_guidance:
                commentary_guidance.append(tradition_guidance[context["tradition"]])

        if context["communication_style"]:
            style_guidance = {
                "formal": "Use scholarly, formal theological language with traditional reverent tone",
                "conversational": "Write in accessible, conversational tone that feels friendly",
                "gentle": "Use gentle, nurturing language that provides comfort and care",
            }
            if context["communication_style"] in style_guidance:
                commentary_guidance.append(
                    style_guidance[context["communication_style"]]
                )

        if context["content_focus"]:
            focus_guidance = {
                "scripture": "Provide deep scriptural analysis and cross-references",
                "devotionals": "Include devotional applications and reflective insights",
                "prayer": "Include contemplative elements and meditation prompts",
                "community": "Highlight community and fellowship implications",
                "growth": "Emphasize spiritual development and maturity",
                "comfort": "Focus on comfort, healing, and peace-bringing elements",
            }

            # Handle multiple content focus areas
            for focus in (
                context["content_focus"]
                if isinstance(context["content_focus"], list)
                else [context["content_focus"]]
            ):
                if focus in focus_guidance:
                    commentary_guidance.append(focus_guidance[focus])

        # Add guidance to metadata
        if commentary_guidance:
            context["commentary_guidance"] = commentary_guidance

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
                "spiritual_guidance": context.get("commentary_guidance", []),
                "tradition": context["tradition"],
                "communication_style": context["communication_style"],
                "content_focus": context["content_focus"],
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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        # Get Authorization header from the actual HTTP request
        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)
        logger.info(
            f"Loaded preferences for user {user_id}: display_name='{prefs.display_name}', use_name_in_ai={prefs.use_name_in_ai}, use_name={request.use_name}"
        )

        # Map communication style to prayer tone if not explicitly provided
        prayer_tone = request.tone
        if hasattr(prefs, "communication_style") and prefs.communication_style:
            tone_mapping = {
                "formal": "liturgical",
                "conversational": "conversational",
                "gentle": "reverent",
            }
            if (
                not request.tone or request.tone == "personal"
            ):  # Default or personal tone
                prayer_tone = tone_mapping.get(prefs.communication_style, request.tone)

        # Build denominational context
        denominational_context = ""
        if (
            hasattr(prefs, "tradition")
            and prefs.tradition
            and prefs.tradition != "none"
        ):
            denominational_context = (
                f"Drawing from {prefs.tradition} spiritual tradition, "
            )

        # Build content focus context based on spiritual interests
        content_focus_context = ""
        if hasattr(prefs, "content_focus") and prefs.content_focus:
            focus_descriptions = {
                "scripture": "incorporating biblical wisdom and scriptural insights",
                "devotionals": "with devotional and reflective elements",
                "prayer": "focusing on contemplative and meditative prayer elements",
                "community": "emphasizing community and fellowship themes",
                "growth": "with emphasis on spiritual development and growth",
                "comfort": "focusing on comfort, peace, and healing themes",
            }

            # Handle multiple content focus areas
            applicable_descriptions = []
            for focus in prefs.content_focus:
                if focus in focus_descriptions:
                    applicable_descriptions.append(focus_descriptions[focus])

            if applicable_descriptions:
                if len(applicable_descriptions) == 1:
                    content_focus_context = f", {applicable_descriptions[0]}"
                else:
                    # Join multiple focus areas
                    content_focus_context = f", {', '.join(applicable_descriptions[:-1])}, and {applicable_descriptions[-1]}"

        # Build enhanced personalized prayer prompt
        base_prompt = f"""Generate a {prayer_tone} prayer in {request.length} length about: {request.prompt}
        
        Prayer requirements:
        - {denominational_context}use {prayer_tone} tone throughout
        - Make it {request.length} in length
        - Include relevant Scripture when appropriate{content_focus_context}
        - Use {prefs.scripture_version} Bible version for any Scripture references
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
            style=prayer_tone,  # Use the mapped tone
            length=request.length,
            include_scripture=True,
            language=getattr(prefs, "language", "english"),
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
                    "tradition": getattr(prefs, "tradition", None),
                    "communication_style": getattr(prefs, "communication_style", None),
                    "content_focus": getattr(prefs, "content_focus", None),
                    "scripture_version": prefs.scripture_version,
                    "language": getattr(prefs, "language", "english"),
                    "mapped_tone": prayer_tone,
                    "original_tone": request.tone,
                    "used_name": request.use_name
                    and prefs.use_name_in_ai
                    and bool(prefs.display_name),
                },
                "agent": "prayer_assistant",
                "timestamp": datetime.utcnow().isoformat(),
                "tone": prayer_tone,  # Return the mapped tone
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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build enhanced personalized context with spiritual preferences
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.communication_style,
            "content_focus": prefs.content_focus,
            "use_name_in_ai": prefs.use_name_in_ai,
            "language": prefs.language,
        }

        # Build spiritual guidance for study guides
        study_guide_guidance = []

        if context["tradition"] and context["tradition"] != "none":
            tradition_guidance = {
                "christian": "Ground study guide in biblical foundation and Christian theological insights",
                "catholic": "Include Catholic Church teachings and theological perspectives",
                "protestant": "Emphasize Protestant theological perspectives and Scripture-centered study",
                "orthodox": "Draw from Orthodox theological tradition and patristic wisdom",
                "nondenominational": "Focus on general Christian faith without specific denominational emphasis",
                "spiritual": "Provide spiritual guidance without specific religious framework, emphasizing universal spiritual principles",
            }
            if context["tradition"] in tradition_guidance:
                study_guide_guidance.append(tradition_guidance[context["tradition"]])

        if context["conversation_style"]:
            style_guidance = {
                "formal": "Use scholarly, academic study guide format with traditional language",
                "conversational": "Write in accessible, discussion-oriented study guide style",
                "gentle": "Use gentle, nurturing language that encourages spiritual growth",
            }
            if context["conversation_style"] in style_guidance:
                study_guide_guidance.append(
                    style_guidance[context["conversation_style"]]
                )

        if context["content_focus"]:
            focus_guidance = {
                "scripture": "Provide deep scriptural analysis with extensive cross-references",
                "devotionals": "Include devotional applications and personal reflection prompts",
                "prayer": "Incorporate contemplative study elements and prayer applications",
                "community": "Highlight group discussion questions and community applications",
                "growth": "Emphasize spiritual development and practical growth applications",
                "comfort": "Focus on comfort, healing, and peace-bringing study elements",
            }

            # Handle multiple content focus areas
            for focus in (
                context["content_focus"]
                if isinstance(context["content_focus"], list)
                else [context["content_focus"]]
            ):
                if focus in focus_guidance:
                    study_guide_guidance.append(focus_guidance[focus])

        # Add guidance to metadata
        if study_guide_guidance:
            context["study_guide_guidance"] = study_guide_guidance

        agent_request = AgentRequest(
            request_id=f"study_guide_{datetime.utcnow().timestamp()}",
            user_id=user_id,
            query=request.topic,
            metadata={
                "verse_reference": request.verse_reference,
                "difficulty": request.difficulty,
                "personalization": context,
                "scripture_version": context["scripture_version"],
                "spiritual_guidance": context.get("study_guide_guidance", []),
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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        auth_header = http_request.headers.get("Authorization")
        prefs = await load_user_preferences(user_id, auth_header)

        # Build personalized context
        context = {
            "display_name": prefs.display_name,
            "tradition": prefs.tradition,
            "scripture_version": prefs.scripture_version,
            "conversation_style": prefs.communication_style,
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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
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
                    "style": prefs.communication_style,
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
                    "conversation_style": prefs.communication_style,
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
        # Always use authenticated user's Firebase UID from JWT token
        user_id = user_info.get("id")  # This is the Firebase UID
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
                "conversation_style": prefs.communication_style,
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
                    "style": prefs.communication_style,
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
                    "conversation_style": prefs.communication_style,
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


# === Backend API Endpoints for Daily Devotionals ===


@app.get("/api/devotionals/check")
async def check_devotional_exists(
    user_id: str,
    date: str,  # Format: YYYY-MM-DD
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Check if a devotional exists for a user on a specific date"""
    try:
        # Verify user authorization (users can only check their own devotionals)
        if user_info.get("id") != user_id:
            raise HTTPException(status_code=403, detail="Unauthorized access")

        # Parse date
        devotional_date = datetime.strptime(date, "%Y-%m-%d").date()

        # Check if devotional exists
        existing = await check_existing_devotional(user_id, devotional_date)

        return {"exists": existing is not None, "devotional": existing}

    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid date format: {e}")
    except Exception as e:
        logger.error(f"Error checking devotional: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/devotionals/save")
async def save_devotional(
    devotional_data: Dict[str, Any],
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Save a devotional to the backend"""
    try:
        user_id = devotional_data.get("userId")
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID is required")

        # Verify user authorization
        if user_info.get("id") != user_id:
            raise HTTPException(status_code=403, detail="Unauthorized access")

        # Extract date from devotional data
        date_str = devotional_data.get("date")
        if not date_str:
            raise HTTPException(status_code=400, detail="Date is required")

        devotional_date = datetime.strptime(date_str, "%Y-%m-%d").date()

        # Save devotional
        await save_devotional_to_backend(
            user_id, devotional_date, devotional_data, "UTC"
        )

        return {"success": True, "message": "Devotional saved successfully"}

    except Exception as e:
        logger.error(f"Error saving devotional: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/users/devotional-subscribers")
async def get_devotional_subscribers():
    """Get list of users subscribed to daily devotionals (admin endpoint)"""
    try:
        # This would be an admin-only endpoint in production
        # Add proper authentication/authorization here

        users = await get_users_for_devotional_generation()
        return {"users": users}

    except Exception as e:
        logger.error(f"Error getting devotional subscribers: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/admin/generate-devotionals")
async def manual_generate_devotionals(
    request: Dict[str, Any] = None,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Manually trigger devotional generation for testing (admin endpoint)"""
    try:
        # This would require admin privileges in production
        # Add proper admin authentication here

        # Check if specific user requested
        user_id = request.get("user_id") if request else None

        if user_id:
            # Generate for specific user
            result = await manual_devotional_generation(user_id)
            return {
                "success": True,
                "message": f"Devotional generation triggered for user {user_id}",
                "result": result,
            }
        else:
            # Trigger batch job for all users
            await daily_devotional_batch_job()
            return {
                "success": True,
                "message": "Daily devotional batch job triggered for all users",
            }

    except Exception as e:
        logger.error(f"Error in manual devotional generation: {e}")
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


@app.post("/ai/admin/trigger-public-devotional")
async def trigger_public_devotional_generation(
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Admin endpoint to manually trigger public devotional generation"""
    try:
        # TODO: Add admin role check here
        user_id = user_info.get("id")
        logger.info(f"Manual public devotional generation triggered by user {user_id}")

        # Call the public devotional generation function
        await generate_daily_public_devotional()

        return {
            "success": True,
            "message": "Public devotional generation completed",
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Error in manual public devotional trigger: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ai/admin/check-missed-devotionals")
async def manual_check_missed_devotionals(
    http_request: Request,
    user_info: Dict[str, Any] = Depends(get_current_user),
):
    """Admin endpoint to manually check and generate missed devotionals"""
    try:
        # TODO: Add admin role check here
        user_id = user_info.get("id")
        logger.info(f"Manual missed devotional check triggered by user {user_id}")

        # Call the missed devotional check function
        await check_and_generate_missed_devotionals()

        return {
            "success": True,
            "message": "Missed devotional check completed",
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Error in manual missed devotional check: {e}")
        raise HTTPException(status_code=500, detail=str(e))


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
