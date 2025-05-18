"""
DevotionalCreatorAgent - Generates personalized devotionals based on user preferences.

This agent creates daily devotionals tailored to users' spiritual needs, reading preferences,
and theological interests. It leverages Llama 4 Scout via Groq to generate devotional content
that integrates relevant scripture, reflections, and practical applications.

Features Redis caching for improved performance and reduced API costs.
"""

import logging
from typing import Dict, List, Any, Optional, Union
from pydantic import Field, BaseModel
import json
import re
from datetime import datetime, timedelta
import os
import sys
from dotenv import load_dotenv

# Add the parent directory to sys.path to import the baseAgent module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import Redis utilities
from utils.redis import CacheManager, RateLimiter

# Import base agent classes
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Import scripture agent for verse retrieval
try:
    from scriptureSearchAgent.scripture_agent import (
        ScriptureSearchAgent,
        ScriptureSearchRequest,
        ScriptureSearchResponse,
    )

    SCRIPTURE_AGENT_AVAILABLE = True
except ImportError:
    SCRIPTURE_AGENT_AVAILABLE = False

# Import LLM client
import groq
import httpx

# Configure logging specific to this agent
logger = logging.getLogger("agent.devotional_creator")

# Load environment variables from .env file if present
env_path = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"
)
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
    logger.info(f"Loaded environment variables from: {env_path}")
else:
    load_dotenv()
    logger.info("Attempted to load .env file from default locations")


class DevotionalTheme(BaseModel):
    """Schema for devotional themes"""

    title: str
    description: str
    key_verses: List[str]
    theological_focus: str


class DevotionalRequest(AgentRequest):
    """Request model for the DevotionalCreatorAgent"""

    # User preferences and context
    user_preferences: Dict[str, Any] = Field(
        default_factory=dict, description="User preferences for personalization"
    )

    # Theme guidance - can be explicit or inferred
    theme: Optional[str] = None
    focus_verses: Optional[List[str]] = None
    theological_focus: Optional[str] = None

    # Format preferences
    length: Optional[str] = "medium"  # Options: "short", "medium", "long"
    include_prayer: bool = True
    include_reflection_questions: bool = True

    # Content preferences
    reading_history: Optional[List[Dict[str, Any]]] = Field(
        default_factory=list, description="Recent reading history to avoid repetition"
    )
    preferred_translation: Optional[str] = "KJV"  # Default to KJV


class DevotionalResponse(AgentResponse):
    """Response model for the DevotionalCreatorAgent"""

    # Core devotional content
    title: str = ""
    date: str = ""
    theme: str = ""
    scripture_references: List[str] = Field(default_factory=list)
    scripture_text: Dict[str, str] = Field(default_factory=dict)
    reflection: str = ""

    # Optional components
    prayer: Optional[str] = None
    reflection_questions: Optional[List[str]] = None
    application: Optional[str] = None

    # Metadata
    estimated_reading_time: Optional[int] = None
    theological_focus: Optional[str] = None


class DevotionalCreatorAgent(BaseAgent):
    """
    Agent for creating personalized daily devotionals.

    This agent generates devotionals tailored to user preferences,
    reading history, and theological interests.
    """

    def __init__(self, config: Dict[str, Any] = None):
        """Initialize the DevotionalCreatorAgent"""
        # Set up default configuration
        config = config or {}
        if "use_caching" not in config:
            config["use_caching"] = True
        if "cache_ttl" not in config:
            config["cache_ttl"] = 86400 * 14  # 14 days for devotional cache by default

        super().__init__(name="devotional_creator", config=config)

        # Initialize Redis caching
        self.devotional_cache = CacheManager(
            namespace="devotional", default_ttl=86400 * 14
        )  # 14 days
        self.theme_cache = CacheManager(
            namespace="devotional_themes", default_ttl=86400 * 30
        )  # 30 days
        self.verse_cache = CacheManager(
            namespace="devotional_verses", default_ttl=86400 * 7
        )  # 7 days

        # Setup rate limiter for LLM API calls
        self.llm_rate_limiter = RateLimiter(
            namespace="devotional_llm", max_calls=50, period=60
        )  # 50 calls per minute

        # Initialize LLM client
        groq_api_key = os.getenv("GROQ_API_KEY")
        if not groq_api_key:
            self.logger.warning("GROQ_API_KEY not found in environment variables")
        self.client = groq.Groq(api_key=groq_api_key)

        # Set model name from config or default
        self.model_name = self.config.get(
            "model_name", "meta-llama/llama-4-scout-17b-16e-instruct"
        )

        # Initialize scripture search agent if available
        self.scripture_agent = None
        if SCRIPTURE_AGENT_AVAILABLE:
            try:
                self.scripture_agent = ScriptureSearchAgent(config=self.config)
                self.logger.info("Successfully initialized ScriptureSearchAgent")
            except Exception as e:
                self.logger.error(f"Failed to initialize ScriptureSearchAgent: {e}")

    async def process(self, request: AgentRequest) -> AgentResponse:
        """
        Process a devotional creation request and generate response.
        This method implements the abstract method required by BaseAgent.

        Args:
            request: The devotional creation request

        Returns:
            The generated devotional response
        """
        # Cast the generic request to our specific type
        if not isinstance(request, DevotionalRequest):
            return DevotionalResponse(
                success=False, error="Request must be of type DevotionalRequest"
            )

        # Use our existing execute method for the actual implementation
        return await self.execute(request)

    async def execute(self, request: DevotionalRequest) -> DevotionalResponse:
        """
        Execute the devotional creation process.

        Args:
            request (DevotionalRequest): The user's request parameters

        Returns:
            DevotionalResponse: The generated devotional
        """
        # Create response object
        response = DevotionalResponse()

        try:
            # 1. Determine devotional theme based on request or generate one
            theme = await self._determine_theme(request)

            # 2. Retrieve relevant scripture passages
            scripture_data = await self._get_scripture_passages(theme, request)

            # 3. Generate devotional content
            devotional_content = await self._generate_devotional_content(
                theme, scripture_data, request
            )

            # 4. Format response
            response = self._format_response(
                devotional_content, scripture_data, request
            )

        except Exception as e:
            self.logger.error(f"Error generating devotional: {str(e)}")
            response.success = False
            response.error = f"Failed to generate devotional: {str(e)}"

        return response

    async def _determine_theme(self, request: DevotionalRequest) -> Dict[str, Any]:
        """
        Determine or generate a theme for the devotional.

        This method will either use the theme provided in the request,
        or generate a suitable theme based on user preferences.
        """
        if request.theme:
            # Use specified theme
            theme_info = {
                "title": request.theme,
                "description": request.theme,
                "theological_focus": request.theological_focus or "general",
                "key_verses": request.focus_verses or [],
            }
            return theme_info

        # Generate a theme based on user preferences
        user_preferences = request.user_preferences

        # Create a cache key based on request parameters
        cache_components = []

        # Add theological focus if present
        if request.theological_focus:
            cache_components.append(f"focus:{request.theological_focus}")

        # Add denomination if present in user preferences
        if user_preferences and user_preferences.get("denomination"):
            cache_components.append(f"denom:{user_preferences['denomination']}")

        # Add interests if present in user preferences (up to 3)
        if user_preferences and user_preferences.get("interests"):
            interests = sorted(user_preferences.get("interests", []))[:3]
            if interests:
                cache_components.append(f"int:{'-'.join(interests)}")

        # If we have components for a cache key, check the cache
        if cache_components:
            cache_key = f"theme:{'-'.join(cache_components)}"
            cached_theme = self.theme_cache.get(cache_key)
            if cached_theme:
                self.logger.info(f"Cache hit for devotional theme: {cache_key}")
                return cached_theme

        # Check API rate limits
        user_id = (
            user_preferences.get("user_id", "anonymous")
            if user_preferences
            else "anonymous"
        )
        if not self.llm_rate_limiter.check_rate_limit(user_id):
            self.logger.warning(f"Rate limit exceeded for user {user_id}")
            # Return a fallback theme instead of throwing an exception
            return {
                "title": "God's Daily Presence",
                "description": "Reflecting on how God is present in our everyday lives",
                "key_verses": ["Matthew 28:20", "Psalm 139:7-10"],
                "theological_focus": "divine presence",
            }

        # Prepare system prompt for theme generation
        system_prompt = """You are a biblical devotional theme generator. Your task is to create a meaningful, 
        spiritually nurturing theme for a daily devotional based on the user's preferences and reading history.
        
        The theme should be specific enough to guide devotional content but broad enough to allow for rich exploration.
        Include a brief description, suggested key verses, and a theological focus area.
        
        Return the theme details in the following JSON format:
        {
            "title": "Theme title",
            "description": "Brief theme description",
            "key_verses": ["Verse reference 1", "Verse reference 2"],
            "theological_focus": "Primary theological focus area"
        }
        """

        # Prepare user prompt
        user_prompt = f"Generate a theme for a devotional with these parameters:\n"

        if user_preferences:
            user_prompt += f"User preferences: {json.dumps(user_preferences)}\n"

        if request.reading_history:
            user_prompt += f"Recent reading history (please avoid these exact themes): {json.dumps(request.reading_history)}\n"

        if request.theological_focus:
            user_prompt += f"Preferred theological focus: {request.theological_focus}\n"

        # Call LLM to generate theme
        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.7,
                max_tokens=700,
            )

            # Parse the response
            theme_json = json.loads(response.choices[0].message.content)

            # Validate the theme format
            required_keys = ["title", "description", "key_verses", "theological_focus"]
            for key in required_keys:
                if key not in theme_json:
                    theme_json[key] = ""

            if not isinstance(theme_json["key_verses"], list):
                theme_json["key_verses"] = (
                    [theme_json["key_verses"]] if theme_json["key_verses"] else []
                )

            # Cache the theme if we have a valid cache key
            if cache_components:
                self.theme_cache.set(cache_key, theme_json)
                self.logger.info(f"Cached devotional theme: {theme_json['title']}")

            return theme_json

        except Exception as e:
            self.logger.error(f"Error generating theme: {str(e)}")
            # Return a fallback theme
            return {
                "title": "God's Grace in Daily Life",
                "description": "Exploring how God's grace manifests in our everyday experiences",
                "key_verses": ["Ephesians 2:8-9", "2 Corinthians 12:9"],
                "theological_focus": "grace",
            }

    async def _get_scripture_passages(
        self, theme: Dict[str, Any], request: DevotionalRequest
    ) -> Dict[str, Any]:
        """
        Retrieve relevant scripture passages based on the theme.

        Uses either specified verses from the theme/request or searches for
        relevant passages using the ScriptureSearchAgent.
        """
        scripture_data = {
            "references": [],
            "texts": {},
            "translation": request.preferred_translation or "KJV",
        }

        # Create cache key from theme and translation
        theme_title = theme.get("title", "").replace(" ", "_")[:20]
        translation = request.preferred_translation or "KJV"
        cache_key = f"verses:{theme_title}:{translation}"

        # Check cache for scripture passages
        cached_scripture = self.verse_cache.get(cache_key)
        if cached_scripture:
            self.logger.info(f"Cache hit for scripture passages: {theme_title}")
            return cached_scripture

        # If scripture agent is available, ensure it's connected to the database
        if self.scripture_agent and not self.scripture_agent.db_pool:
            try:
                await self.scripture_agent.connect()
                self.logger.info("Connected to scripture database")
            except Exception as e:
                self.logger.error(f"Failed to connect to scripture database: {str(e)}")

        # Check if we have specified verses in the theme or request
        key_verses = theme.get("key_verses", [])
        focus_verses = request.focus_verses or []
        verse_references = key_verses + focus_verses

        # Deduplicate verses
        verse_references = list(set(verse_references))

        if not verse_references and self.scripture_agent:
            # No verses specified, use scripture agent to find relevant verses
            try:
                search_request = ScriptureSearchRequest(
                    query=theme["title"] + " " + theme["description"],
                    user_preferences={
                        "preferred_translation": request.preferred_translation or "KJV",
                        "limit": 3,
                        "use_vector_search": True,
                    },
                )
                search_response = await self.scripture_agent.execute(search_request)

                if search_response.success and search_response.verses:
                    for verse in search_response.verses:
                        reference = verse.reference
                        if reference:
                            verse_references.append(reference)
                            scripture_data["texts"][reference] = verse.text
            except Exception as e:
                self.logger.error(f"Error searching for relevant verses: {str(e)}")

        # If we still don't have verses, add some default ones
        if not verse_references:
            verse_references = ["Psalm 23:1-6", "Romans 8:28", "John 3:16"]

        # Get the text for each verse reference if not already fetched
        missing_verses = [
            ref for ref in verse_references if ref not in scripture_data["texts"]
        ]
        if missing_verses and self.scripture_agent:
            for verse_ref in missing_verses:
                try:
                    # Check verse cache first
                    verse_cache_key = f"verse:{verse_ref}:{translation}"
                    cached_verse = self.verse_cache.get(verse_cache_key)

                    if cached_verse:
                        self.logger.info(f"Cache hit for verse: {verse_ref}")
                        scripture_data["texts"][verse_ref] = cached_verse
                    else:
                        # Use get_verses_by_reference which properly handles verse ranges
                        verses = await self.scripture_agent.get_verses_by_reference(
                            verse_ref, translation
                        )

                        if verses:
                            # For verse ranges, concatenate the text with spaces
                            verse_text = " ".join(verse["text"] for verse in verses)
                            scripture_data["texts"][verse_ref] = verse_text

                            # Cache the verse text
                            self.verse_cache.set(verse_cache_key, verse_text)
                except Exception as e:
                    self.logger.error(f"Error fetching verse {verse_ref}: {str(e)}")

        # Ensure references list is populated
        scripture_data["references"] = verse_references

        # Cache the scripture data
        self.verse_cache.set(cache_key, scripture_data)

        return scripture_data

    async def _generate_devotional_content(
        self,
        theme: Dict[str, Any],
        scripture_data: Dict[str, Any],
        request: DevotionalRequest,
    ) -> Dict[str, Any]:
        """
        Generate the main content of the devotional using the LLM.

        Combines the theme and scripture passages to create a cohesive devotional.
        """
        # Create cache key from theme title, scripture references, and length
        theme_title = theme.get("title", "").replace(" ", "_")[:20]
        scripture_refs = "-".join(
            sorted(scripture_data.get("references", []))[:3]
        ).replace(" ", "_")[:50]
        length_choice = request.length or "medium"

        cache_key_parts = [theme_title, scripture_refs, length_choice]

        # Add denomination to cache key if present
        denomination = request.user_preferences.get("denomination", "")
        if denomination:
            cache_key_parts.append(denomination.replace(" ", "_"))

        # Add prayer and reflection flags to cache key
        if request.include_prayer:
            cache_key_parts.append("prayer")
        if request.include_reflection_questions:
            cache_key_parts.append("questions")

        cache_key = f"devotional:{'_'.join(cache_key_parts)}"

        # Check cache for existing devotional
        cached_devotional = self.devotional_cache.get(cache_key)
        if cached_devotional:
            self.logger.info(f"Cache hit for devotional content: {theme_title}")
            return cached_devotional

        # Check API rate limits
        user_id = (
            request.user_preferences.get("user_id", "anonymous")
            if request.user_preferences
            else "anonymous"
        )
        if not self.llm_rate_limiter.check_rate_limit(user_id):
            self.logger.warning(f"Rate limit exceeded for user {user_id}")
            # Return a minimal content structure in case of rate limiting
            return {
                "title": theme["title"],
                "reflection": "We're currently experiencing high demand. Please try again in a minute.",
                "prayer": (
                    "Lord, grant us patience in waiting and wisdom in all things."
                    if request.include_prayer
                    else None
                ),
                "reflection_questions": (
                    ["How can I practice patience today?"]
                    if request.include_reflection_questions
                    else None
                ),
                "application": "Take a moment to reflect on God's timing in your life.",
                "estimated_reading_time": 1,
            }

        # Determine length parameters
        length_params = {
            "short": {
                "reflection_length": "approximately 200-300 words",
                "prayer_length": "a brief 2-3 sentence prayer",
                "questions_count": 1,
            },
            "medium": {
                "reflection_length": "approximately 400-600 words",
                "prayer_length": "a 4-5 sentence prayer",
                "questions_count": 2,
            },
            "long": {
                "reflection_length": "approximately 800-1200 words",
                "prayer_length": "a detailed 6-8 sentence prayer",
                "questions_count": 3,
            },
        }

        length_guide = length_params.get(length_choice, length_params["medium"])

        # Prepare scripture context
        scripture_context = ""
        for ref in scripture_data["references"]:
            text = scripture_data["texts"].get(ref, "[Scripture text not available]")
            scripture_context += f"{ref}: {text}\n\n"

        # Prepare system prompt for devotional generation
        system_prompt = """You are a skilled biblical devotional writer with deep theological knowledge and pastoral sensitivity.
        Your task is to create a spiritually enriching daily devotional that connects scripture with practical life application.
        
        The devotional should include:
        1. A meaningful title that captures the essence of the devotional
        2. A reflection that explores the scripture passages, draws theological insights, and connects with daily life
        3. A prayer that relates to the theme (if requested)
        4. Reflection questions that guide further contemplation (if requested)
        5. A practical application suggestion
        
        Your writing should be spiritually nurturing, theologically sound, and accessible to a general Christian audience.
        """

        # Add denominational sensitivity if specified in user preferences
        if denomination:
            system_prompt += f"\n\nPlease ensure the devotional is sensitive to {denomination} theological perspectives."

        # Prepare user prompt
        user_prompt = f"""Please create a devotional with the following specifications:

Theme: {theme['title']} - {theme['description']}
Theological focus: {theme['theological_focus']}

Scripture passages to incorporate:
{scripture_context}

Length guidelines:
- Reflection: {length_guide['reflection_length']}
- Prayer: {length_guide['prayer_length'] if request.include_prayer else "No prayer needed"}
- Reflection questions: {length_guide['questions_count'] if request.include_reflection_questions else "No questions needed"}

Format your response as a JSON object with the following structure:
{{
    "title": "Devotional title",
    "reflection": "Main devotional reflection text",
    "prayer": "Prayer text (if requested)",
    "reflection_questions": ["Question 1", "Question 2", ...],
    "application": "A practical application suggestion",
    "estimated_reading_time": estimated reading time in minutes (integer)
}}
"""

        # Call LLM to generate devotional content
        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.7,
                max_tokens=2500,
            )

            # Parse the response
            devotional_json = json.loads(response.choices[0].message.content)

            # Cache the devotional content
            self.devotional_cache.set(cache_key, devotional_json)
            self.logger.info(
                f"Cached devotional content: {devotional_json.get('title', theme['title'])}"
            )

            return devotional_json

        except Exception as e:
            self.logger.error(f"Error generating devotional content: {str(e)}")
            # Return a minimal content structure in case of error
            return {
                "title": theme["title"],
                "reflection": "Unable to generate devotional content at this time.",
                "prayer": (
                    "Lord, guide us in understanding your Word."
                    if request.include_prayer
                    else None
                ),
                "reflection_questions": (
                    ["How does this scripture speak to you?"]
                    if request.include_reflection_questions
                    else None
                ),
                "application": "Consider reading the scripture again and reflecting on its meaning for your life.",
                "estimated_reading_time": 1,
            }

    def _format_response(
        self,
        content: Dict[str, Any],
        scripture_data: Dict[str, Any],
        request: DevotionalRequest,
    ) -> DevotionalResponse:
        """
        Format the LLM response into the standardized DevotionalResponse.
        """
        response = DevotionalResponse()

        # Basic devotional content
        response.title = content.get("title", "Daily Devotional")
        response.date = datetime.now().strftime("%Y-%m-%d")
        response.theme = request.theme or content.get("theme", "")
        response.scripture_references = scripture_data["references"]
        response.scripture_text = scripture_data["texts"]
        response.reflection = content.get("reflection", "")

        # Optional components
        if request.include_prayer:
            response.prayer = content.get("prayer", "")

        if request.include_reflection_questions:
            response.reflection_questions = content.get("reflection_questions", [])

        response.application = content.get("application", "")

        # Metadata
        response.estimated_reading_time = content.get("estimated_reading_time", 5)
        response.theological_focus = request.theological_focus or ""

        return response

    async def cleanup(self):
        """Close all resources used by the agent."""
        try:
            # Disconnect ScriptureSearchAgent from database if connected
            if self.scripture_agent and self.scripture_agent.db_pool:
                await self.scripture_agent.disconnect()
                self.logger.info("Disconnected from scripture database")

            # Close Redis connections
            if hasattr(self, "devotional_cache"):
                await self.devotional_cache.close()
                self.logger.info("Closed devotional cache Redis connection")

            if hasattr(self, "theme_cache"):
                await self.theme_cache.close()
                self.logger.info("Closed theme cache Redis connection")

            if hasattr(self, "verse_cache"):
                await self.verse_cache.close()
                self.logger.info("Closed verse cache Redis connection")

            if hasattr(self, "llm_rate_limiter"):
                await self.llm_rate_limiter.close()
                self.logger.info("Closed rate limiter Redis connection")

        except Exception as e:
            self.logger.error(f"Error closing resources: {str(e)}")

    async def __aenter__(self):
        """Support for async context manager."""
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Cleanup resources when exiting async context manager."""
        await self.cleanup()
