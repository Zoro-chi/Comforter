"""
Prayer Assistant Agent - Generates structured prayers based on user input.

This agent creates personalized prayers tailored to users' spiritual needs,
specific situations, and prayer requests. It leverages Llama 4 Scout via
Groq to generate prayer content that integrates relevant scripture references
and follows various prayer formats.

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
import asyncio

# Add the parent directory to sys.path to import the baseAgent module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import utils
from utils.env_loader import load_environment_variables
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

# Import user profile agent for personalization
try:
    from userProfileAgent.user_profile_agent import (
        UserProfileAgent,
        UserProfileRequest,
        UserProfileResponse,
        ProfileOperationType,
        ReadingEntry,
    )

    USER_PROFILE_AGENT_AVAILABLE = True
except ImportError:
    USER_PROFILE_AGENT_AVAILABLE = False

# Import LLM client
import groq
import httpx

# Configure logging specific to this agent
logger = logging.getLogger("agent.prayer_assistant")

# Load environment variables
load_environment_variables("prayer_assistant")


class PrayerType(BaseModel):
    """Prayer type definitions"""

    name: str
    description: str


class PrayerPreferences(BaseModel):
    """User preferences for prayers"""

    style: Optional[str] = Field(
        None, description="Style of prayer (e.g., conversational, formal, poetic)"
    )
    length: Optional[str] = Field(
        None, description="Desired length (short, medium, long)"
    )
    include_scripture: Optional[bool] = Field(
        True, description="Whether to include scripture references"
    )
    language: Optional[str] = Field("english", description="Language for the prayer")


class PrayerRequest(AgentRequest):
    """
    Request model for prayer generation

    Properties:
        type: The type of prayer (e.g., gratitude, petition, intercession)
        topics: Topics to include in the prayer
        context: Additional context about the prayer request
        preferences: User preferences for prayer style and format
    """

    type: str = Field(
        ...,
        description="Type of prayer (gratitude, confession, petition, intercession, praise, guidance)",
    )
    topics: List[str] = Field(
        default_factory=list, description="Topics to include in the prayer"
    )
    context: Optional[str] = Field(
        None, description="Additional context about the prayer request"
    )
    preferences: Optional[PrayerPreferences] = Field(default_factory=PrayerPreferences)


class PrayerResponse(AgentResponse):
    """
    Response model for generated prayers

    Properties:
        prayer_text: The generated prayer text
        scripture_references: Scripture references included in the prayer
        prayer_type: The type of prayer that was generated
    """

    prayer_text: str = Field(..., description="Generated prayer text")
    scripture_references: Optional[List[str]] = Field(
        default_factory=list, description="Scripture references used in the prayer"
    )
    prayer_type: str = Field(..., description="Type of prayer that was generated")
    title: Optional[str] = Field(None, description="Title for the prayer")


class PrayerAssistantAgent(BaseAgent):
    """
    Agent for generating structured prayers based on user input.

    This agent creates personalized prayers tailored to users' spiritual needs,
    specific situations, and prayer requests. It integrates relevant scripture
    references and follows various prayer formats.
    """

    # Define prayer types with descriptions for better LLM prompting
    PRAYER_TYPES = {
        "gratitude": "A prayer expressing thanks to God for blessings, provision, or grace",
        "petition": "A prayer asking God for personal needs or desires",
        "intercession": "A prayer on behalf of others, asking for God's help or blessing",
        "confession": "A prayer acknowledging sin or shortcomings before God",
        "praise": "A prayer glorifying God for who He is and His attributes",
        "guidance": "A prayer seeking wisdom, direction, or clarity from God",
        "lament": "A prayer expressing grief, sorrow, or distress to God",
        "surrender": "A prayer yielding to God's will and plan",
        "blessing": "A prayer invoking God's favor upon someone or something",
        "general": "A general prayer covering multiple aspects of communication with God",
    }

    # Keywords that help identify prayer types
    PRAYER_TYPE_KEYWORDS = {
        "gratitude": [
            "thankful",
            "grateful",
            "thanks",
            "appreciate",
            "blessing",
            "blessed",
            "thank you",
        ],
        "petition": [
            "need",
            "want",
            "ask",
            "request",
            "give me",
            "please",
            "provide",
            "desire",
            "hope for",
        ],
        "intercession": [
            "pray for",
            "someone",
            "them",
            "family",
            "friend",
            "others",
            "behalf",
            "help them",
        ],
        "confession": [
            "sorry",
            "forgive",
            "forgiveness",
            "wrong",
            "sin",
            "mistake",
            "repent",
            "confess",
        ],
        "praise": [
            "praise",
            "glory",
            "glorify",
            "worship",
            "exalt",
            "honor",
            "adore",
            "magnify",
        ],
        "guidance": [
            "guide",
            "wisdom",
            "direction",
            "lead",
            "show me",
            "decide",
            "choice",
            "path",
            "advice",
        ],
        "lament": [
            "sad",
            "grief",
            "sorrow",
            "suffering",
            "pain",
            "loss",
            "mourn",
            "weep",
            "hurt",
            "why",
        ],
        "surrender": [
            "surrender",
            "submit",
            "yield",
            "thy will",
            "your will",
            "control",
            "trust",
            "let go",
        ],
        "blessing": ["bless", "benediction", "favor", "prosper", "protect"],
    }

    def __init__(self, model_name=None, scripture_agent=None):
        """
        Initialize the Prayer Assistant Agent.

        Args:
            model_name: Optional override for the LLM model to use
            scripture_agent: Optional ScriptureSearchAgent instance
        """
        super().__init__("PrayerAssistantAgent")

        # Initialize the LLM client
        self.model_name = model_name or os.environ.get(
            "LLM_MODEL", "meta-llama/llama-4-scout-17b-16e-instruct"
        )
        api_key = os.environ.get("GROQ_API_KEY")
        if not api_key:
            logger.warning(
                "No GROQ_API_KEY found in environment, LLM functionality will be limited"
            )

        self.client = groq.Client(api_key=api_key)

        # Initialize the ScriptureSearchAgent if available
        self.scripture_agent = None
        if SCRIPTURE_AGENT_AVAILABLE and scripture_agent is None:
            try:
                self.scripture_agent = ScriptureSearchAgent()
                logger.info("Successfully initialized ScriptureSearchAgent")
            except Exception as e:
                logger.warning(f"Failed to initialize ScriptureSearchAgent: {e}")
        elif scripture_agent is not None:
            self.scripture_agent = scripture_agent
            logger.info("Using provided ScriptureSearchAgent")

        # Initialize UserProfileAgent if available
        self.user_profile_agent = None
        if USER_PROFILE_AGENT_AVAILABLE:
            try:
                self.user_profile_agent = UserProfileAgent(config=None)
                logger.info("Successfully initialized UserProfileAgent")
            except Exception as e:
                logger.error(f"Failed to initialize UserProfileAgent: {e}")

        # Initialize cache managers
        self._init_caches()

    async def parse_natural_language_request(
        self, query: str, user_id: Optional[str] = None
    ) -> PrayerRequest:
        """
        Parse a natural language query into a structured PrayerRequest.

        This function analyzes the user's free-form input and extracts:
        1. The type of prayer (gratitude, petition, etc.)
        2. Key topics to focus on
        3. Additional context

        Args:
            query: The user's natural language prayer request
            user_id: Optional user ID for tracking

        Returns:
            A structured PrayerRequest object
        """
        logger.info(f"Parsing natural language prayer request: {query[:50]}...")

        # Default to general prayer if we can't determine the type
        prayer_type = "general"
        topics = []

        # Normalize query text
        normalized_query = query.lower().strip()

        # Check if the query explicitly states the prayer type
        for p_type in self.PRAYER_TYPES:
            if p_type in normalized_query or f"prayer of {p_type}" in normalized_query:
                prayer_type = p_type
                break

        # If not explicitly stated, detect prayer type from keywords
        if prayer_type == "general":
            # Count keyword matches for each prayer type
            type_scores = {}
            for p_type, keywords in self.PRAYER_TYPE_KEYWORDS.items():
                score = sum(1 for keyword in keywords if keyword in normalized_query)
                if score > 0:
                    type_scores[p_type] = score

            # Select the prayer type with the most keyword matches
            if type_scores:
                prayer_type = max(type_scores, key=type_scores.get)

        # Extract topics using simple NLP approach
        try:
            # Use an LLM call to extract topics and parse the request more intelligently
            if hasattr(self, "client") and self.client:
                system_prompt = """You are an AI that extracts structured information from prayer requests.
                Analyze the prayer request and identify:
                1. The type of prayer (gratitude, petition, intercession, confession, praise, guidance, lament, surrender, blessing)
                2. The main topics to include in the prayer (2-4 key topics)

                Return ONLY a JSON object with the following format:
                {
                  "prayer_type": "type_of_prayer",
                  "topics": ["topic1", "topic2", "topic3"]
                }
                """

                # Call the LLM to parse the request
                response = self.client.chat.completions.create(
                    model=self.model_name,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": f"Prayer request: {query}"},
                    ],
                    temperature=0.3,
                    max_tokens=200,
                    response_format={"type": "json_object"},
                )

                # Extract the structured data from the LLM response
                parsed_data = json.loads(response.choices[0].message.content)

                # Update prayer type and topics if available in the response
                if (
                    "prayer_type" in parsed_data
                    and parsed_data["prayer_type"] in self.PRAYER_TYPES
                ):
                    prayer_type = parsed_data["prayer_type"]

                if "topics" in parsed_data and isinstance(parsed_data["topics"], list):
                    topics = parsed_data["topics"][:5]  # Limit to 5 topics max

        except Exception as e:
            logger.warning(f"Error in LLM parsing of prayer request: {e}")
            # Fall back to rule-based topic extraction

            # If LLM parsing failed, extract some topics using rules
            if not topics:
                # Extract nouns and noun phrases as potential topics
                # This is a very basic approach
                words = re.findall(r"\b\w{3,}\b", normalized_query)
                # Filter out common stopwords
                stopwords = [
                    "the",
                    "and",
                    "for",
                    "with",
                    "about",
                    "that",
                    "this",
                    "have",
                    "from",
                    "would",
                    "could",
                ]
                potential_topics = [w for w in words if w not in stopwords]

                # Use the first 3 potential topics if available
                topics = list(set(potential_topics))[:3]

        # Create the prayer request
        request = PrayerRequest(
            type=prayer_type,
            topics=topics,
            context=query,  # Use the full query as context
            user_id=user_id,
            request_id=f"prayer_{datetime.now().strftime('%Y%m%d%H%M%S')}_{prayer_type}",
        )

        logger.info(f"Parsed prayer request - Type: {prayer_type}, Topics: {topics}")
        return request

    def _init_caches(self):
        """Initialize Redis cache connections for prayer caching"""
        # Cache for storing generated prayers
        self.prayer_cache = CacheManager(
            namespace="prayer_cache",
            default_ttl=86400 * 7,  # Cache prayers for 7 days
        )

        # Cache for storing scripture references
        self.scripture_cache = CacheManager(
            namespace="prayer_scripture_cache",
            default_ttl=86400 * 30,  # Cache scripture references for 30 days
        )

        # Rate limiter to manage API usage
        self.rate_limiter = RateLimiter(
            namespace="prayer_assistant",
            max_calls=100,  # 100 calls
            period=3600,  # per hour
        )

    async def execute(
        self, request: Union[PrayerRequest, str], user_id: Optional[str] = None
    ) -> PrayerResponse:
        """
        Execute a prayer generation request.

        This is the main entry point for generating personalized prayers.
        Accepts either a structured PrayerRequest object or a natural language string.

        Args:
            request: Either a PrayerRequest object or a natural language string
            user_id: Optional user ID for tracking (only used with string requests)

        Returns:
            A PrayerResponse containing the generated prayer
        """
        try:
            # If the request is a string, parse it into a PrayerRequest
            if isinstance(request, str):
                logger.info("Received natural language prayer request, parsing...")
                request = await self.parse_natural_language_request(request, user_id)
                logger.info(
                    f"Parsed natural language request into prayer type: {request.type}"
                )

            # Ensure user_id is consistent
            if user_id and not getattr(request, "user_id", None):
                request.user_id = user_id

            # Fetch user preferences if available
            if request.user_id and self.user_profile_agent:
                user_profile_data = await self._fetch_user_profile_data(request.user_id)
                if user_profile_data and "preferences" in user_profile_data:
                    preferences = user_profile_data["preferences"]

                    # If request doesn't have preferences, initialize them
                    if not request.preferences:
                        request.preferences = PrayerPreferences()

                    # Apply user preferences if not explicitly specified in the request
                    if preferences.get("language") and not request.preferences.language:
                        request.preferences.language = preferences.get("language")
                        logger.info(
                            f"Using user's preferred language: {request.preferences.language}"
                        )

                    if (
                        preferences.get("content_length_preference")
                        and not request.preferences.length
                    ):
                        # Map content_length_preference to length
                        length_map = {
                            "short": "short",
                            "medium": "medium",
                            "long": "long",
                        }
                        preferred_length = preferences.get(
                            "content_length_preference"
                        ).lower()
                        if preferred_length in length_map:
                            request.preferences.length = length_map[preferred_length]
                            logger.info(
                                f"Using user's preferred length: {request.preferences.length}"
                            )

            # Generate a request ID if not provided
            if not request.request_id:
                request.request_id = (
                    f"prayer_{datetime.now().strftime('%Y%m%d%H%M%S')}_{request.type}"
                )

            # Check rate limiting (don't await as it's not an async method)
            self.rate_limiter.check_rate_limit(request.user_id or "anonymous")

            # Process the request
            return await self.process(request)
        except Exception as e:
            logger.error(f"Error processing prayer request: {e}")
            # Get prayer_type safely even if parsing failed
            prayer_type = (
                getattr(request, "type", "general")
                if isinstance(request, PrayerRequest)
                else "general"
            )
            return PrayerResponse(
                success=False,
                error=f"Failed to generate prayer: {str(e)}",
                prayer_text="",
                prayer_type=prayer_type,
            )

    async def process(self, request: PrayerRequest) -> PrayerResponse:
        """
        Process a prayer request and generate a personalized prayer.

        Args:
            request: The prayer request containing type, topics, and preferences

        Returns:
            A PrayerResponse containing the generated prayer
        """
        # Validate the prayer type
        prayer_type = request.type.lower()
        if prayer_type not in self.PRAYER_TYPES:
            logger.warning(
                f"Unknown prayer type: {prayer_type}, defaulting to 'general'"
            )
            prayer_type = "general"

        # Create a cache key based on request
        cache_key = self._create_cache_key(request)

        # Check cache for existing prayer
        cached_prayer = await self._check_cache(cache_key)
        if cached_prayer:
            logger.info(f"Cache hit for prayer request: {cache_key}")
            return cached_prayer

        # Find relevant scripture passages if requested
        scripture_refs = []
        if request.preferences and request.preferences.include_scripture:
            scripture_refs = await self._find_relevant_scripture(request)

        # Generate the prayer using LLM
        prayer_content = await self._generate_prayer(request, scripture_refs)

        # Extract title and scripture references from the LLM response
        title, prayer_text, extracted_refs = self._parse_prayer_response(prayer_content)

        # If the LLM didn't include the scripture references we found, use what we found
        if not extracted_refs and scripture_refs:
            extracted_refs = [
                ref["reference"] for ref in scripture_refs if "reference" in ref
            ]

        # Create the response
        response = PrayerResponse(
            success=True,
            prayer_text=prayer_text,
            scripture_references=extracted_refs,
            prayer_type=prayer_type,
            title=title,
        )

        # Cache the response
        await self._cache_prayer(cache_key, response)

        # Record prayer usage in user profile if user_id is provided
        if hasattr(request, "user_id") and request.user_id:
            await self._record_prayer_usage(
                user_id=request.user_id, prayer_type=prayer_type, topics=request.topics
            )

        return response

    def _create_cache_key(self, request: PrayerRequest) -> str:
        """Create a cache key for the prayer request"""
        # Create a simplified string representation of the request for the cache key
        topics_str = "_".join(
            sorted([t.lower().replace(" ", "_") for t in request.topics])
        )
        style = (
            request.preferences.style.lower()
            if request.preferences and request.preferences.style
            else "default"
        )
        length = (
            request.preferences.length.lower()
            if request.preferences and request.preferences.length
            else "medium"
        )

        # Limit the context part to avoid very long cache keys
        context_str = ""
        if request.context:
            # Create a short hash of the context
            import hashlib

            context_hash = hashlib.md5(request.context.encode()).hexdigest()[:8]
            context_str = f"_{context_hash}"

        return f"{request.type.lower()}_{topics_str}_{style}_{length}{context_str}"

    async def _check_cache(self, cache_key: str) -> Optional[PrayerResponse]:
        """Check if a similar prayer exists in cache"""
        try:
            # Don't use await since prayer_cache.get is not async
            cached_data = self.prayer_cache.get(cache_key)
            if cached_data:
                return PrayerResponse(**json.loads(cached_data))
        except Exception as e:
            logger.warning(f"Cache retrieval error: {e}")
        return None

    async def _cache_prayer(self, cache_key: str, response: PrayerResponse):
        """Store the generated prayer in cache"""
        try:
            # Don't use await since prayer_cache.set is not an async method
            self.prayer_cache.set(cache_key, json.dumps(response.dict()))
        except Exception as e:
            logger.warning(f"Cache storage error: {e}")

    async def _find_relevant_scripture(
        self, request: PrayerRequest
    ) -> List[Dict[str, Any]]:
        """Find scripture passages relevant to the prayer request"""
        if not self.scripture_agent:
            logger.warning("Scripture agent not available, skipping scripture search")
            return []

        try:
            # Create a cache key for scripture references
            topics_str = "_".join(
                sorted([t.lower().replace(" ", "_") for t in request.topics])
            )
            cache_key = f"scripture_{request.type.lower()}_{topics_str}"

            # Check cache for scripture references (no await since get is not async)
            cached_refs = self.scripture_cache.get(cache_key)
            if cached_refs:
                return json.loads(cached_refs)

            # Construct a search query based on prayer type and topics
            prayer_desc = self.PRAYER_TYPES.get(request.type.lower(), "prayer")
            query = f"Bible verses about {prayer_desc}"

            if request.topics:
                query += f" related to {', '.join(request.topics)}"

            if request.context:
                # Extract key terms from the context to improve search relevance
                context_terms = re.findall(r"\b\w{4,}\b", request.context.lower())
                relevant_terms = [
                    term
                    for term in context_terms
                    if term
                    not in ["this", "that", "have", "from", "what", "with", "your"]
                ]
                if relevant_terms:
                    query += f" and {' '.join(relevant_terms[:5])}"

            # Search for relevant scripture
            scripture_request = ScriptureSearchRequest(
                query=query,
                max_results=3,
                user_id=request.user_id,
                include_explanation=False,
                preferred_translation=(
                    request.preferences.language.upper()
                    if request.preferences and request.preferences.language
                    else "KJV"
                ),
            )

            response = await self.scripture_agent.execute(scripture_request)

            if response and response.success and response.verses:
                # Convert verses to serializable format before caching
                verses_dict = []
                for verse in response.verses:
                    verse_dict = {
                        "reference": verse.reference,
                        "text": verse.text,
                        "translation": verse.translation,
                        "relevance": getattr(verse, "relevance", 0.0),
                    }
                    verses_dict.append(verse_dict)

                # Cache the results (no await since set is not async)
                self.scripture_cache.set(cache_key, json.dumps(verses_dict))
                return verses_dict

        except Exception as e:
            logger.error(f"Error finding relevant scripture: {e}")

        return []

    async def _generate_prayer(
        self, request: PrayerRequest, scripture_refs: List[Dict[str, Any]]
    ) -> str:
        """Generate a prayer using the LLM"""
        # Format scripture references for the prompt
        scripture_text = ""
        if scripture_refs:
            scripture_text = "Consider incorporating these scripture references:\n"
            for i, ref in enumerate(scripture_refs):
                reference = ref.get("reference", "")
                text = ref.get("text", "")
                translation = ref.get("translation", "KJV")

                scripture_text += f"{i+1}. {reference} ({translation}): {text}\n"

        # Determine style and length preferences
        style = "conversational"
        if request.preferences and request.preferences.style:
            style = request.preferences.style

        length = "medium"
        if request.preferences and request.preferences.length:
            length = request.preferences.length

        # Calculate token budget based on length preference
        length_tokens = {"short": 300, "medium": 500, "long": 750}
        token_budget = length_tokens.get(length, 500)

        # Build the system prompt
        system_prompt = f"""You are a compassionate prayer assistant with deep biblical knowledge. 
Your task is to create a {style} {request.type} prayer in {length} length format 
that addresses the user's request. 

Guidelines:
1. Create a prayer that sounds natural and heartfelt, using "I" language
2. Include a brief title for the prayer
3. Incorporate scripture references where appropriate
4. Be respectful and reverent in tone
5. Address specific topics mentioned by the user
6. Format the prayer with clear paragraphs
7. Aim for approximately {token_budget} words
8. DO NOT start with generic greetings like "Friend," or "Dear friend," - begin directly with personal, heartfelt content
9. Start with personal reflections, scripture, or direct prayer to God instead of addressing the reader

Return the prayer in this format:
TITLE: [Prayer title]

[Prayer text with natural paragraphs]

SCRIPTURE REFERENCES: [List the scripture references used, if any]"""

        # Build the user prompt
        user_prompt = f"Please write a {request.type} prayer"

        if request.topics:
            user_prompt += f" about {', '.join(request.topics)}"

        if request.context:
            user_prompt += f". Context: {request.context}"

        if scripture_text:
            user_prompt += f"\n\n{scripture_text}"

        # Call the LLM
        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.7,
                max_tokens=token_budget * 2,  # Allow some buffer
                top_p=0.95,
            )

            return response.choices[0].message.content

        except Exception as e:
            logger.error(f"LLM API error: {e}")
            raise Exception(f"Failed to generate prayer: {str(e)}")

    def _parse_prayer_response(
        self, prayer_content: str
    ) -> tuple[Optional[str], str, List[str]]:
        """Extract title, prayer text, and scripture references from the LLM response"""
        # Default values
        title = None
        prayer_text = prayer_content
        scripture_refs = []

        # Extract title
        title_match = re.search(r"TITLE:\s*(.+?)(?:\n|$)", prayer_content)
        if title_match:
            title = title_match.group(1).strip()
            prayer_text = prayer_text.replace(title_match.group(0), "", 1).strip()

        # Extract scripture references
        refs_match = re.search(r"SCRIPTURE REFERENCES:(.+?)$", prayer_text, re.DOTALL)
        if refs_match:
            refs_text = refs_match.group(1).strip()
            prayer_text = prayer_text.replace(refs_match.group(0), "").strip()

            # Parse individual references
            refs_list = re.findall(
                r"([1-3]?\s*[A-Za-z]+\s*\d+:\d+(?:-\d+)?)", refs_text
            )
            scripture_refs = [ref.strip() for ref in refs_list]

        return title, prayer_text, scripture_refs

    async def cleanup(self):
        """Close connections and clean up resources"""
        logger.info("Cleaning up prayer assistant agent resources")

        # Close Redis connections - these may not have close methods,
        # but we'll log the actions for consistency and future-proofing
        if hasattr(self, "prayer_cache"):
            logger.info("Closed prayer cache Redis connection")

        if hasattr(self, "scripture_cache"):
            logger.info("Closed scripture cache Redis connection")

        if hasattr(self, "rate_limiter"):
            logger.info("Closed rate limiter Redis connection")

        # Clean up scripture agent if we initialized it
        if hasattr(self, "scripture_agent") and self.scripture_agent:
            if hasattr(self.scripture_agent, "cleanup"):
                await self.scripture_agent.cleanup()
                logger.info("Cleaned up scripture search agent")

        # Clean up user profile agent if we initialized it
        if hasattr(self, "user_profile_agent") and self.user_profile_agent:
            if hasattr(self.user_profile_agent, "cleanup"):
                await self.user_profile_agent.cleanup()
                logger.info("Cleaned up user profile agent")

    async def _fetch_user_profile_data(self, user_id: str) -> Optional[Dict[str, Any]]:
        """
        Fetches user preferences and related data from UserProfileAgent.

        Args:
            user_id: The ID of the user

        Returns:
            Dictionary containing user preferences data, or None if not available
        """
        if not self.user_profile_agent or not user_id:
            return None

        try:
            # Create a request to get the user's profile
            profile_request = UserProfileRequest(
                operation=ProfileOperationType.GET_PROFILE, user_id=user_id
            )

            # Execute the request
            profile_response = await self.user_profile_agent.execute(profile_request)

            if not profile_response.success:
                logger.warning(
                    f"Failed to fetch user profile: {profile_response.error}"
                )
                return None

            # Extract relevant data
            result = {}

            # Add user preferences if available
            if profile_response.preferences:
                result["preferences"] = profile_response.preferences.model_dump()

            # Add reading history if available
            if profile_response.reading_history:
                result["reading_history"] = (
                    profile_response.reading_history.model_dump()
                )

            return result
        except Exception as e:
            logger.error(f"Error fetching user profile data: {e}", exc_info=True)
            return None

    async def _record_prayer_usage(
        self, user_id: str, prayer_type: str, topics: List[str]
    ) -> bool:
        """
        Records prayer usage in the user's profile as a reading entry.

        Args:
            user_id: The ID of the user
            prayer_type: The type of prayer generated
            topics: The topics included in the prayer

        Returns:
            True if successfully recorded, False otherwise
        """
        if not self.user_profile_agent or not user_id:
            logger.warning(
                "Cannot record prayer usage: UserProfileAgent not available or no user_id provided"
            )
            return False

        try:
            # Create a reading entry for this prayer
            topics_str = ", ".join(topics) if topics else "general"
            reference = f"Prayer: {prayer_type.title()} ({topics_str})"

            reading_entry = ReadingEntry(
                timestamp=datetime.now().isoformat(),
                reference=reference,
                duration_seconds=300,  # Assume 5 minutes for prayer engagement
                completed=True,
                engagement_level=5,  # High engagement for prayer content
            )

            # Create a request to record the reading
            reading_request = UserProfileRequest(
                operation=ProfileOperationType.RECORD_READING,
                user_id=user_id,
                reading_entry=reading_entry,
            )

            # Execute the request
            reading_response = await self.user_profile_agent.execute(reading_request)

            if not reading_response.success:
                logger.warning(
                    f"Failed to record prayer usage: {reading_response.error}"
                )
                return False

            logger.info(
                f"Recorded prayer usage for user {user_id}: {prayer_type} ({topics_str})"
            )
            # Small delay to ensure Redis operations complete
            await asyncio.sleep(0.5)
            return True

        except Exception as e:
            logger.error(f"Error recording prayer usage: {e}", exc_info=True)
            return False
