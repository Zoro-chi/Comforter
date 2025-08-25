# Basic structure for StudyGuideAgent
import asyncio
import os
import sys
import random  # Added for jitter in backoff strategy
from typing import Dict, List, Any, Optional, Union
from pydantic import Field, BaseModel, validator
import groq
import json
import re  # Added import for regular expressions
from datetime import datetime  # Added import for datetime
import uuid  # Added import for generating unique IDs
from enum import Enum  # Added for AudienceLevel

# Add the parent directory to sys.path to import the baseAgent module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse
from utils.redis import CacheManager, RateLimiter
from scriptureSearchAgent.scripture_agent import (
    ScriptureSearchAgent,
    ScriptureSearchRequest,
)

# Import user profile agent if available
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

# Configure logging
import logging

logger = logging.getLogger(__name__)


class AudienceLevel(str, Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"
    GENERAL = "general"  # Added a general option


class StudyGuideSection(BaseModel):
    title: str
    content: Optional[str] = ""
    scripture_references: Optional[List[str]] = Field(default_factory=list)
    questions: Optional[List[str]] = Field(default_factory=list)
    activities: Optional[List[str]] = Field(default_factory=list)

    # Custom validator to ensure lists are initialized properly
    @validator("scripture_references", "questions", "activities", pre=True)
    def ensure_list(cls, v):
        if v is None:
            return []
        if isinstance(v, str):
            # Handle case where a string was provided instead of a list
            return [v]
        return v


class SectionAnalysis(BaseModel):
    section_title: str
    commentary: str
    cross_references: Optional[List[str]] = Field(default_factory=list)
    linguistic_insights: Optional[str] = None

    # Custom validator to ensure lists are initialized properly
    @validator("cross_references", pre=True)
    def ensure_list(cls, v):
        if v is None:
            return []
        if isinstance(v, str):
            # Handle case where a string was provided instead of a list
            return [v]
        return v


class StudyGuideRequest(AgentRequest):
    """Request model for the StudyGuideAgent."""

    topic: Optional[str] = None
    book: Optional[str] = None
    chapter: Optional[int] = None
    verses: Optional[str] = None  # e.g., "1-10" or "1,3,5-7"
    theme: Optional[str] = None
    audience_level: str = Field(
        default="beginner", description="E.g., beginner, intermediate, advanced"
    )
    guide_length: str = Field(default="medium", description="E.g., short, medium, long")
    include_historical_context: bool = True
    include_key_themes: bool = True
    include_reflection_questions: bool = True
    include_application_points: bool = True
    preferred_translation: str = "KJV"
    user_preferences: Dict[str, Any] = Field(default_factory=dict)


class StudyGuideResponse(AgentResponse):
    """Response model for the StudyGuideAgent."""

    title: str = ""
    introduction: str = ""
    scripture_focus: Optional[str] = None  # Added from process method initialization
    target_audience: Optional[str] = None  # Added from process method initialization
    estimated_duration: Optional[str] = None  # Added from parser
    sections: List[StudyGuideSection] = Field(
        default_factory=list
    )  # Changed from outline, using new model
    scripture_references: List[str] = Field(default_factory=list)
    scripture_text: Dict[str, str] = Field(default_factory=dict)
    historical_context: Optional[str] = None
    key_themes: List[str] = Field(
        default_factory=list
    )  # Changed to List[str] and default_factory
    detailed_analysis: List[SectionAnalysis] = Field(
        default_factory=list
    )  # Changed to List[SectionAnalysis]
    reflection_questions: List[str] = Field(
        default_factory=list
    )  # Changed to List[str] and default_factory
    application_points: List[str] = Field(
        default_factory=list
    )  # Changed to List[str] and default_factory
    conclusion: Optional[str] = None
    further_study: List[str] = Field(
        default_factory=list
    )  # Changed to List[str] and default_factory
    prayer_focus: Optional[str] = None  # Added from parser
    glossary: List[Dict[str, str]] = Field(
        default_factory=list
    )  # Added from parser, assuming list of term:definition dicts
    error_message: Optional[str] = None  # Added for consistency

    # Extra validators to ensure list fields are always properly initialized
    @validator(
        "scripture_references",
        "key_themes",
        "reflection_questions",
        "application_points",
        "further_study",
        "glossary",
        pre=True,
    )
    def ensure_lists(cls, v):
        if v is None:
            return []
        return v

    @validator("sections", pre=True)
    def ensure_sections(cls, v):
        if v is None:
            return []
        return v

    @validator("detailed_analysis", pre=True)
    def ensure_analyses(cls, v):
        if v is None:
            return []
        return v


class StudyGuideAgent(BaseAgent):
    def __init__(self, config: Dict[str, Any] = None):
        super().__init__(name="study_guide_agent", config=config)
        groq_api_key = os.getenv("GROQ_API_KEY")
        if not groq_api_key:
            logger.warning("GROQ_API_KEY not found in environment variables")
        self.client = groq.Groq(api_key=groq_api_key)
        self.model_name = self.config.get(
            "model_name", "meta-llama/llama-4-scout-17b-16e-instruct"
        )

        self._init_caches_and_limiter()
        self.scripture_agent = ScriptureSearchAgent()

        # Initialize UserProfileAgent if available
        self.user_profile_agent = None
        if USER_PROFILE_AGENT_AVAILABLE:
            try:
                self.user_profile_agent = UserProfileAgent(config=self.config)
                logger.info("Successfully initialized UserProfileAgent")
            except Exception as e:
                logger.error(f"Failed to initialize UserProfileAgent: {e}")

        logger.info("StudyGuideAgent initialized.")

    def _init_caches_and_limiter(self):
        """Initializes Redis caches and rate limiter."""
        self.guide_cache = CacheManager(
            namespace="study_guide", default_ttl=86400 * 7
        )  # 7 days
        self.rate_limiter = RateLimiter(
            namespace="study_guide_llm", max_calls=30, period=60
        )  # 30 calls per minute

        # Use even more conservative limits to avoid rate limiting issues
        # Reduce to 5 searches per minute with longer period to distribute requests
        self.search_rate_limiter = RateLimiter(
            namespace="study_guide_scripture", max_calls=5, period=60
        )

        self.max_retries = 3  # Increase max retries for rate-limited operations
        self.retry_delay_base = (
            2  # Base delay in seconds between retries (will use exponential backoff)
        )
        logger.info("StudyGuideAgent caches and rate limiter initialized.")

    async def parse_natural_language_request(
        self, query: str, user_id: Optional[str] = None
    ) -> StudyGuideRequest:
        """
        Parses a natural language query into a StudyGuideRequest object using an LLM.
        """
        logger.info(f"Parsing natural language request for user {user_id}: '{query}'")

        system_prompt = f"""
You are an intelligent assistant that converts natural language requests for Bible study guides into a structured JSON format.
The user will provide a query, and you need to extract the relevant parameters for generating a study guide.
Today's date is {datetime.now().strftime('%Y-%m-%d')}.

Please extract the following fields if present in the query. If a field is not mentioned, omit it from the JSON or use a sensible default if specified below:
- topic: (string) The main topic of the study (e.g., "forgiveness", "Sermon on the Mount").
- book: (string) The specific book of the Bible (e.g., "John", "Genesis").
- chapter: (integer) The chapter number.
- verses: (string) The verse or verse range (e.g., "16-18", "1", "5,7,10-12").
- theme: (string) A specific theme to focus on (e.g., "God's sovereignty", "love and compassion").
- audience_level: (string) Suggested audience level. Options: "beginner", "intermediate", "advanced". Default to "intermediate" if not specified.
- guide_length: (string) Desired length of the guide. Options: "short", "medium", "long". Default to "medium" if not specified.
- include_historical_context: (boolean) Whether to include historical context. Default to true.
- include_key_themes: (boolean) Whether to include key themes. Default to true.
- include_reflection_questions: (boolean) Whether to include reflection questions. Default to true.
- include_application_points: (boolean) Whether to include application points. Default to true.
- preferred_translation: (string) Preferred Bible translation (e.g., "NIV", "KJV"). Default to "KJV".

Respond ONLY with a valid JSON object containing these fields.
Example Query: "Create a study guide on John chapter 3, verses 16 to 18, for beginners. Make it short and use NIV."
Example JSON Output:
{{
  "book": "John",
  "chapter": 3,
  "verses": "16-18",
  "audience_level": "beginner",
  "guide_length": "short",
  "preferred_translation": "NIV",
  "include_historical_context": true,
  "include_key_themes": true,
  "include_reflection_questions": true,
  "include_application_points": true
}}

If the query is about a topic like "love", the JSON might be:
{{
  "topic": "love",
  "audience_level": "intermediate",
  "guide_length": "medium",
  "preferred_translation": "KJV",
  "include_historical_context": true,
  "include_key_themes": true,
  "include_reflection_questions": true,
  "include_application_points": true
}}
"""
        extracted_json_str = "{}"  # Initialize to empty JSON string
        try:
            if not self.rate_limiter.check_rate_limit(user_id or "anonymous"):
                logger.warning(f"Rate limit exceeded for NL parsing for user {user_id}")
                # Fallback to basic topic-based request
                return StudyGuideRequest(topic=query, user_id=user_id)

            completion = self.client.chat.completions.create(
                model=self.model_name,  # Or a model specifically fine-tuned for parsing if available
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": query},
                ],
                temperature=0.1,  # Low temperature for deterministic parsing
                response_format={"type": "json_object"},
                max_tokens=500,
            )
            extracted_json_str = completion.choices[0].message.content
            logger.debug(f"LLM response for NL parsing: {extracted_json_str}")

            parsed_params = json.loads(extracted_json_str)

            # Ensure boolean defaults are correctly applied if LLM omits them
            # Pydantic models handle defaults well, but explicit is safer with LLM output
            parsed_params.setdefault("include_historical_context", True)
            parsed_params.setdefault("include_key_themes", True)
            parsed_params.setdefault("include_reflection_questions", True)
            parsed_params.setdefault("include_application_points", True)
            parsed_params.setdefault("audience_level", "intermediate")
            parsed_params.setdefault("guide_length", "medium")
            parsed_params.setdefault("preferred_translation", "KJV")

            return StudyGuideRequest(user_id=user_id, **parsed_params)

        except json.JSONDecodeError as e:
            logger.error(
                f"Failed to parse JSON from LLM for NL query: {e}. Raw: {extracted_json_str}"
            )
            # Fallback: treat the entire query as a topic
            return StudyGuideRequest(topic=query, user_id=user_id)
        except Exception as e:
            logger.error(
                f"Error during natural language request parsing: {e}", exc_info=True
            )
            # Fallback: treat the entire query as a topic
            return StudyGuideRequest(topic=query, user_id=user_id)

    async def execute(
        self, request: Union[StudyGuideRequest, str], user_id: Optional[str] = None
    ) -> StudyGuideResponse:
        """
        Executes the study guide generation process.
        Can accept a StudyGuideRequest object or a natural language string.
        """
        parsed_request: StudyGuideRequest
        if isinstance(request, str):
            logger.info(
                f"Received natural language request string: '{request}' for user_id: {user_id}"
            )
            parsed_request = await self.parse_natural_language_request(request, user_id)
            # Ensure user_id from execute call is preserved if not set by parser, or if parser sets it to None
            if user_id and parsed_request.user_id is None:
                parsed_request.user_id = user_id
            elif parsed_request.user_id is None and user_id is None:  # if both are None
                logger.warning("User ID is None for parsed request and execute call.")

        elif isinstance(request, StudyGuideRequest):
            parsed_request = request
            # Ensure user_id from execute call is used if request.user_id is not set
            if user_id and not parsed_request.user_id:
                parsed_request.user_id = user_id
        else:
            return StudyGuideResponse(
                success=False,
                error="Invalid request type. Must be StudyGuideRequest or string.",
            )

        return await self.process(parsed_request, user_id)

    async def process(
        self, request: StudyGuideRequest, user_id: Optional[str] = None
    ) -> StudyGuideResponse:
        cache_key = self._generate_cache_key(request)
        # Ensure user_id on request is consistent if provided in args
        if user_id and (not request.user_id or request.user_id != user_id):
            request.user_id = user_id
        elif not request.user_id and user_id:
            request.user_id = user_id

        # Fetch user preferences if available
        user_profile_data = None
        if request.user_id and self.user_profile_agent:
            user_profile_data = await self._fetch_user_profile_data(request.user_id)
            if user_profile_data and "preferences" in user_profile_data:
                # Add user preferences to the request
                preferences = user_profile_data["preferences"]

                # Apply user preferences to the request if not explicitly specified
                if (
                    preferences.get("preferred_translation")
                    and not request.preferred_translation
                ):
                    request.preferred_translation = preferences.get(
                        "preferred_translation"
                    )
                    logger.info(
                        f"Using user's preferred translation: {request.preferred_translation}"
                    )

                if (
                    preferences.get("reading_level")
                    and request.audience_level == "beginner"
                ):
                    # Map reading_level to audience_level
                    reading_level = preferences.get("reading_level")
                    if reading_level in ["beginner", "intermediate", "advanced"]:
                        request.audience_level = reading_level
                        logger.info(
                            f"Using user's preferred reading level: {request.audience_level}"
                        )

                if (
                    preferences.get("content_length_preference")
                    and request.guide_length == "medium"
                ):
                    request.guide_length = preferences.get("content_length_preference")
                    logger.info(
                        f"Using user's preferred content length: {request.guide_length}"
                    )

                # Store preferences in user_preferences for the LLM prompt
                request.user_preferences.update(
                    {
                        "favorite_books": preferences.get("favorite_books", []),
                        "topics_of_interest": preferences.get("topics_of_interest", []),
                        "theological_leaning": preferences.get("theological_leaning"),
                    }
                )

        cached_response_json = self.guide_cache.get(cache_key)  # Removed await
        if cached_response_json:
            try:
                # Assuming cached_response_json is a string, parse it.
                # If CacheManager.get already returns parsed JSON, this might need adjustment.
                # Based on redis_utils.py, CacheManager.get calls load_json, so it should be parsed.
                cached_response_data = (
                    cached_response_json  # If get returns parsed JSON
                )
                if isinstance(cached_response_json, str):  # If get returns a string
                    cached_response_data = json.loads(cached_response_json)

                logger.info(f"Cache hit for request_id: {request.request_id or 'N/A'}")
                return StudyGuideResponse(**cached_response_data)
            except json.JSONDecodeError as e:
                logger.error(f"Error decoding cached JSON for key {cache_key}: {e}")
            except Exception as e:  # Catch Pydantic validation errors or other issues
                logger.error(
                    f"Error loading cached response from data for key {cache_key}: {e}"
                )

        logger.info(
            f"Processing study guide request_id: {request.request_id or 'N/A'} - Topic: {request.topic}"
        )

        response = StudyGuideResponse(
            request_id=request.request_id or str(uuid.uuid4()),
            user_id=request.user_id,
            title=f"Study Guide on {request.topic or self._determine_scripture_focus(request)[0]}",
            scripture_focus=self._determine_scripture_focus(request)[0],
            target_audience=request.audience_level,
            scripture_references=self._determine_scripture_focus(request)[1],
        )

        # Fetch scripture texts if specific references are part of the request focus
        if response.scripture_references:
            fetched_texts = await self._fetch_scripture_texts(
                response.scripture_references, request.preferred_translation
            )
            response.scripture_text = fetched_texts
            if any(
                "[Error fetching scripture text" in text
                for text in fetched_texts.values()
            ) or any(
                "[Scripture text not found" in text for text in fetched_texts.values()
            ):
                response.error_message = "Failed to retrieve some scripture texts."

        # Rate Limiting Check
        if not self.rate_limiter.check_rate_limit(
            request.user_id or "anonymous"
        ):  # Changed from is_allowed and removed await
            logger.warning(
                f"Rate limit exceeded for user: {request.user_id or 'anonymous'}"
            )
            response.error_message = "Rate limit exceeded. Please try again later."
            self.guide_cache.set(cache_key, response.model_dump_json())  # Removed await
            return response

        # Construct LLM Prompt
        llm_prompt = self._construct_llm_prompt(
            request, response.scripture_focus, response.scripture_text
        )

        try:
            logger.info(
                f"Sending request to LLM for study guide content. Request ID: {response.request_id}"
            )
            # Corrected: Removed await from synchronous Groq API call
            chat_completion = self.client.chat.completions.create(
                messages=[
                    {
                        "role": "system",
                        "content": "You are a theological expert assistant specializing in creating comprehensive, accurate, and engaging Bible study guides in a structured JSON format. Your primary goal is to ALWAYS produce a valid JSON object adhering to the requested schema. If the request covers a very large scope (e.g., an entire book), prioritize generating a well-structured, representative overview rather than exhaustive detail that might lead to invalid JSON. Adhere strictly to the requested JSON schema.",
                    },
                    {"role": "user", "content": llm_prompt},
                ],
                model=self.model_name,
                temperature=0.6,
                response_format={"type": "json_object"},
            )
            generated_content_json = chat_completion.choices[0].message.content
            logger.info(
                f"LLM response received for request ID: {response.request_id}. Length: {len(generated_content_json)}"
            )

            # Parse LLM response and populate the response object
            response = self._parse_llm_response(
                generated_content_json, response, request
            )

        except groq.APIConnectionError as e:
            logger.error(f"Groq API connection error: {e}")
            response.error_message = "Failed to connect to the language model service."
        except groq.RateLimitError as e:
            logger.error(f"Groq API rate limit exceeded: {e}")
            response.error_message = (
                "Language model service rate limit exceeded. Please try again later."
            )
        except groq.APIStatusError as e:
            logger.error(f"Groq API status error: {e.status_code} - {e.response}")
            response.error_message = f"Language model service error: {e.message or 'Unknown API error'}. Status: {e.status_code}"
        except Exception as e:
            logger.error(
                f"Error during LLM call or content parsing for request ID {response.request_id}: {e}",
                exc_info=True,
            )
            if not response.error_message:
                response.error_message = f"Failed to generate study guide content: An unexpected error occurred."
            response.title = (
                response.title
                or f"Error Generating Study Guide for {request.topic or 'Selected Scriptures'}"
            )
            if (
                not response.introduction
                or response.introduction == "No introduction provided."
            ):
                response.introduction = (
                    "An error occurred while trying to generate the study guide."
                )

        if (
            "error" in (response.introduction or "").lower()
            and not response.error_message
        ):
            response.error_message = response.introduction
        elif response.error_message and (
            "error" not in (response.introduction or "").lower()
        ):
            response.introduction = f"An error occurred: {response.error_message}"

        self.guide_cache.set(cache_key, response.model_dump_json())  # Removed await
        logger.info(
            f"Study guide processing complete for request_id: {response.request_id}. Error: {response.error_message or 'None'}"
        )

        # Record study guide usage in user profile
        if user_id:
            await self._record_study_guide_usage(
                user_id=user_id,
                references=response.scripture_references,
                topic=request.topic,
            )

        return response

    async def process_request(self, request: AgentRequest) -> AgentResponse:
        """
        Process a request using the agent's execute method.

        This method provides compatibility with the orchestrator service
        which expects a process_request method.

        Args:
            request: The request to process

        Returns:
            The processed response
        """
        # Convert AgentRequest to StudyGuideRequest
        metadata = request.metadata or {}

        study_guide_request = StudyGuideRequest(
            request_id=request.request_id,
            user_id=request.user_id,
            topic=metadata.get("topic", request.query),
            audience_level=metadata.get("difficulty", "intermediate"),
            preferred_translation=metadata.get("scripture_version", "ESV"),
            user_preferences=metadata.get("personalization", {}),
        )

        # Execute the study guide creation
        study_response = await self.execute(study_guide_request, request.user_id)

        # Convert StudyGuideResponse to AgentResponse
        return AgentResponse(
            success=study_response.success,
            content=study_response.content,
            error=study_response.error,
            metadata=study_response.metadata,
        )

    def _determine_scripture_focus(
        self, request: StudyGuideRequest
    ) -> tuple[str, List[str]]:
        """Determines the primary scripture focus for the study guide."""
        if request.book:
            if request.chapter:
                if request.verses:
                    ref = f"{request.book} {request.chapter}:{request.verses}"
                    return f"Focus on {ref}.", [ref]
                ref = f"{request.book} {request.chapter}"
                return f"Focus on the entirety of {ref}.", [ref]
            return f"Focus on the book of {request.book}.", [request.book]
        elif request.topic:
            return (
                f"Focus on the topic: {request.topic}. Please identify key scripture passages related to this topic.",
                [],
            )
        elif request.theme:
            return (
                f"Focus on the theme: {request.theme}. Please identify key scripture passages related to this theme.",
                [],
            )
        return (
            "Generate a general study guide. Please select an appropriate scripture focus.",
            [],
        )

    async def _fetch_scripture_texts(
        self, references: List[str], translation: str
    ) -> Dict[str, str]:
        """Fetches texts for the given scripture references."""
        texts = {}
        if not self.scripture_agent:
            logger.error("ScriptureSearchAgent not initialized.")
            return {
                ref: "[Scripture text not available - agent error]"
                for ref in references
            }

        # Process references with retry capability for rate limiting
        for ref in references:
            retry_count = 0
            book_only = False

            # Process and clean the reference
            cleaned_ref = ref.strip()

            # First, check if this reference has any chapter:verse notation
            if ":" not in cleaned_ref:
                parts = cleaned_ref.split()

                # Check for numbered books (1 John, 2 Timothy, etc.)
                if len(parts) >= 2 and parts[0] in ["1", "2", "3"]:
                    # e.g., "1 John" with no chapter/verse specified
                    if len(parts) == 2 and not any(c.isdigit() for c in parts[1]):
                        book_only = True
                    # e.g., "1 John 3" - this has a chapter number
                    elif len(parts) > 2 and any(c.isdigit() for c in parts[2]):
                        book_only = False
                    else:
                        book_only = True
                # Check for single-word books (John, Philippians, etc.)
                elif len(parts) == 1:
                    book_only = True
                # Check for multi-word books with no numbers (Song of Solomon)
                elif not any(any(c.isdigit() for c in part) for part in parts):
                    book_only = True
                # If there's a digit but no colon, it's probably a chapter reference (John 3)
                elif any(c.isdigit() for p in parts for c in p):
                    book_only = False
                else:
                    book_only = True
            else:
                # Contains chapter:verse notation
                book_only = False

            while (
                retry_count <= self.max_retries
            ):  # Loop includes initial try + retries
                try:
                    # Check for rate limiting first with improved retry capability
                    if not self.search_rate_limiter.check_rate_limit(
                        "scripture_search"
                    ):
                        # If we haven't exceeded our retry limit, use exponential backoff and try again
                        if retry_count < self.max_retries:
                            retry_count += 1

                            # Calculate wait time using exponential backoff with jitter
                            wait_time = self.retry_delay_base * (2 ** (retry_count - 1))
                            # Add a small random jitter to prevent thundering herd problem
                            jitter = random.uniform(0, 0.5)
                            total_wait = wait_time + jitter

                            logger.warning(
                                f"Rate limit hit for scripture search: '{ref}'. Retry {retry_count}/{self.max_retries} "
                                + f"(waiting {total_wait:.2f}s)"
                            )

                            # Wait with exponential backoff strategy
                            await asyncio.sleep(total_wait)
                            continue  # Retry this reference
                        else:
                            # If we're out of retries, handle gracefully with informative messages
                            logger.warning(
                                f"Rate limit exceeded for ScriptureSearchAgent after {retry_count} retries - reference: {ref}"
                            )

                            # Add more user-friendly messages for rate-limited references
                            if book_only:
                                texts[ref] = (
                                    f"[Note: {ref} is an entire book. For this study guide, we'll focus on key "
                                    + f"themes and selected passages rather than showing the complete text. "
                                    + f"Please refer to a Bible for the full text.]"
                                )
                            else:
                                texts[ref] = (
                                    f"[Scripture text for {ref} is temporarily unavailable. "
                                    + f"The study guide will still provide analysis based on this passage.]"
                                )
                            break  # Exit the retry loop for this reference

                    if book_only:
                        # For book-level references, handle strategically
                        logger.info(f"Handling book-level reference: '{ref}'")

                        # In case of well-known books, select most relevant/representative verses
                        if ref.lower() in [
                            "john",
                            "psalms",
                            "genesis",
                            "romans",
                            "revelation",
                        ]:
                            # For popular books, select key opening verses that give context
                            if ref.lower() == "john":
                                expanded_ref = f"{ref} 1:1-5"  # John's prologue is key
                            elif ref.lower() == "psalms":
                                expanded_ref = f"{ref} 1:1-3"  # Psalm 1 intro
                            elif ref.lower() == "genesis":
                                expanded_ref = (
                                    f"{ref} 1:1-5"  # Creation account beginning
                                )
                            elif ref.lower() == "romans":
                                expanded_ref = (
                                    f"{ref} 1:1-7"  # Paul's greeting and theme intro
                                )
                            elif ref.lower() == "revelation":
                                expanded_ref = (
                                    f"{ref} 1:1-3"  # Introduction to Revelation
                                )
                        else:
                            # Default handling - use first few verses of chapter 1
                            expanded_ref = f"{ref} 1:1-5"

                        logger.info(
                            f"Using strategic sample from {expanded_ref} for book overview"
                        )

                        search_req = ScriptureSearchRequest(
                            query=expanded_ref,
                            user_preferences={"preferred_translation": translation},
                        )
                    else:
                        # Use the specific reference as provided
                        search_req = ScriptureSearchRequest(
                            query=ref,
                            user_preferences={"preferred_translation": translation},
                        )

                    search_res = await self.scripture_agent.execute(search_req)
                    if search_res.success and search_res.verses:
                        # Join all returned verses with the proper references
                        verse_texts = []
                        for verse in search_res.verses:
                            verse_texts.append(f"{verse.reference}: {verse.text}")

                        # For book-level references, add a contextual note
                        if book_only:
                            book_note = f"[Note: {ref} contains multiple chapters. This is a sample from the beginning of the book.]"
                            texts[ref] = f"{book_note}\n\n" + " ".join(verse_texts)
                        else:
                            texts[ref] = " ".join(verse_texts)
                    else:
                        error_msg = search_res.error or "Unknown error"
                        logger.warning(
                            f"Could not find scripture text for '{ref}': {error_msg}"
                        )

                        if "rate limit" in error_msg.lower():
                            texts[ref] = (
                                f"[Scripture text for {ref} is currently unavailable due to rate limiting. Please try again later.]"
                            )
                        else:
                            texts[ref] = (
                                f"[Scripture text not found for {ref}] - {error_msg}"
                            )

                    # If we get here, we were successful, break out of retry loop
                    break

                except Exception as e:
                    logger.error(
                        f"Error fetching scripture text for {ref}: {e}", exc_info=True
                    )

                    # Provide more helpful error messages based on error type
                    if "rate" in str(e).lower() or "limit" in str(e).lower():
                        if retry_count < self.max_retries:
                            retry_count += 1
                            wait_time = self.retry_delay_base * (2 ** (retry_count - 1))
                            jitter = random.uniform(0, 0.5)
                            total_wait = wait_time + jitter

                            logger.warning(
                                f"Rate limit exception for '{ref}'. Retry {retry_count}/{self.max_retries} "
                                + f"(waiting {total_wait:.2f}s)"
                            )
                            await asyncio.sleep(total_wait)
                            continue

                    # If we're out of retries or it's not a rate limit error, add appropriate message
                    if "rate" in str(e).lower() or "limit" in str(e).lower():
                        texts[ref] = (
                            f"[Scripture text for {ref} is currently unavailable due to rate limiting. Please try again later.]"
                        )
                    elif book_only:
                        # Special handling for book-level references
                        texts[ref] = (
                            f"[{ref} is an entire book. Please refer to a Bible or Bible app to read the complete text.]"
                        )
                    else:
                        texts[ref] = (
                            f"[Error retrieving scripture text for {ref}. Please try again later.]"
                        )

                    # Exit retry loop for this reference after handling the exception
                    break

        return texts

    def _construct_llm_prompt(
        self,
        request: StudyGuideRequest,
        scripture_focus_prompt: str,
        scripture_texts: Dict[str, str],
    ) -> str:
        """Constructs the detailed prompt for the LLM."""
        prompt = (
            f"Please generate a Bible study guide with the following specifications:\\n"
        )
        prompt += scripture_focus_prompt + "\\n"
        if (
            "entirety of the book" in scripture_focus_prompt
            or "book of" in scripture_focus_prompt
        ):
            prompt += "IMPORTANT: Since this request is for an entire book, provide a high-level overview for sections like 'Detailed Analysis/Commentary'. Focus on major themes, structure, and key passages rather than verse-by-verse detail to ensure the response is manageable and the JSON is valid.\\n"

        if request.theme:
            prompt += f"Overarching Theme: {request.theme}\\n"
        prompt += f"Audience Level: {request.audience_level}\\n"
        prompt += f"Desired Guide Length: {request.guide_length} (this should influence depth and breadth)\\n"
        prompt += f"Preferred Bible Translation for primary references: {request.preferred_translation}\\n"

        prompt += "\\nSections to include:\\n"
        prompt += "- Title for the study guide\\n"
        prompt += "- Brief Introduction: Setting the stage for the study.\\n"
        if request.include_historical_context:
            prompt += (
                "- Historical and Cultural Context: Relevant background information.\\n"
            )
        prompt += "- Scripture Passages: List the primary scripture reference(s) used. If a topic was provided, list the passages you identified as central to that topic.\\n"

        if scripture_texts:
            prompt += "\\nActual Scripture Texts to Analyze (use these for your detailed analysis):\\n"
            for ref, text in scripture_texts.items():
                prompt += f"- {ref}: {text}\\n"
            prompt += "\\n"

            # Check if any texts contain error markers and provide guidance
            has_errors = any(
                ("[Error" in text or "[Scripture text not" in text or "[Note:" in text)
                for text in scripture_texts.values()
            )
            if has_errors:
                prompt += "\\nNOTE: Some scripture texts could not be fully retrieved. For any references where the full text is not available:\\n"
                prompt += "- Focus your analysis on the texts that are available\\n"
                prompt += "- For book-level references (e.g., 'Philippians'), provide a high-level overview based on your knowledge\\n"
                prompt += "- When specific verses are missing, you may briefly mention their general theme based on your knowledge\\n"
                prompt += "- In all cases, prioritize accuracy - do not invent or fabricate specific verse content\\n\\n"

        prompt += "- Outline: A structured outline of the passage(s) or topic.\\n"
        if request.include_key_themes:
            prompt += "- Key Themes: Identify and briefly explain the main themes.\\n"
        prompt += "- Detailed Analysis/Commentary: A deeper dive into the meaning, interpretation, and significance of the text. This is the core of the study guide.\\n"
        if request.include_reflection_questions:
            prompt += "- Reflection Questions: Thought-provoking questions for personal or group study.\\n"
        if request.include_application_points:
            prompt += (
                "- Application Points: How to apply the learnings to modern life.\\n"
            )
        prompt += "- Conclusion: Summarizing the key takeaways.\\n"
        prompt += (
            "- Further Study (Optional): Suggestions for related passages or topics.\\n"
        )

        if request.user_preferences:
            prompt += "\\nConsider these user preferences for personalization:\\n"

            # Add favorite books if available
            if (
                "favorite_books" in request.user_preferences
                and request.user_preferences["favorite_books"]
            ):
                prompt += f"- Favorite books: {', '.join(request.user_preferences['favorite_books'])}\\n"
                prompt += (
                    "  (Consider drawing connections to these books where relevant)\\n"
                )

            # Add topics of interest if available
            if (
                "topics_of_interest" in request.user_preferences
                and request.user_preferences["topics_of_interest"]
            ):
                prompt += f"- Topics of interest: {', '.join(request.user_preferences['topics_of_interest'])}\\n"
                prompt += (
                    "  (Connect study material to these topics where appropriate)\\n"
                )

            # Add theological leaning if available
            if (
                "theological_leaning" in request.user_preferences
                and request.user_preferences["theological_leaning"]
            ):
                prompt += f"- Theological perspective: {request.user_preferences['theological_leaning']}\\n"
                prompt += "  (Be respectful of this perspective in your analysis)\\n"

        prompt += """\\nPlease format your response as a single JSON object with the following keys and structure:
- "title": (string) - The main title for the study guide. REQUIRED.
- "introduction": (string) - A brief introduction to the study. REQUIRED.
- "estimated_duration": (optional string) - E.g., "Approx. 45-60 minutes".
- "sections": (array of objects) - Each object representing a main section of the study guide, with the following keys. REQUIRED (as empty array [] if none).
    - "title": (string) - Title of the section. REQUIRED.
    - "content": (string) - Main content/commentary for this section. REQUIRED (use empty string if none).
    - "scripture_references": (array of strings) - Specific scriptures discussed in this section. REQUIRED. ALWAYS include this field as [], never null.
    - "questions": (array of strings) - Questions related to this section. REQUIRED. ALWAYS include this field as [], never null.
    - "activities": (array of strings) - Activities related to this section. REQUIRED. ALWAYS include this field as [], never null.
- "historical_context": (optional string) - Historical and cultural background.
- "key_themes": (array of strings) - List of key themes identified. REQUIRED (as empty array [] if none).
- "detailed_analysis": (array of objects) - In-depth analysis of specific scripture portions or concepts. REQUIRED (as empty array [] if none).
  Each object MUST have ALL of these properties:
    - "section_title": (string) - A title for this piece of analysis (e.g., "Analysis of John 3:16"). REQUIRED.
    - "commentary": (string) - The detailed commentary. REQUIRED.
    - "cross_references": (array of strings) - Related scripture references. REQUIRED. ALWAYS include this field as [], never null.
    - "linguistic_insights": (optional string) - Insights into original languages, key terms, etc.
- "reflection_questions": (array of strings) - General reflection questions for the whole study. REQUIRED (as empty array [] if none).
- "application_points": (array of strings) - Points on how to apply the study to life. REQUIRED (as empty array [] if none).
- "conclusion": (optional string) - A concluding summary.
- "further_study": (array of strings) - Suggestions for further reading or study. REQUIRED (as empty array [] if none).
- "prayer_focus": (optional string) - A suggested prayer focus.
- "glossary": (array of objects) - Each object with "term" (string) and "definition" (string). REQUIRED (as empty array [] if none).

\\nVERY IMPORTANT: For ALL array fields (scripture_references, questions, activities, cross_references, key_themes, reflection_questions, application_points, further_study, glossary), ALWAYS provide an empty array ([]) instead of null or omitting the field, even when there is no content. This is crucial for proper serialization.

\\nFor object fields like sections and detailed_analysis items, always populate all required fields.
\\nIf a field is optional and not applicable, you may omit it or set its value to null.
\\nThe "scripture_references" field at the top level of the JSON (which you should populate based on the provided scripture focus or your analysis of a topic) should be an array of strings listing the primary scripture passages for the entire guide.

\\nHere's an example of a correctly structured section object:
{
  "title": "Historical Context of John 3",
  "content": "This conversation between Jesus and Nicodemus took place during the early ministry of Jesus.",
  "scripture_references": ["John 3:1-2"],
  "questions": ["What time of day did Nicodemus come to Jesus?"],
  "activities": []
}

\\nHere's an example of a correctly structured detailed_analysis object:
{
  "section_title": "Analysis of John 3:16",
  "commentary": "This verse explains God's motivation for sending Jesus to earth.",
  "cross_references": ["Romans 5:8", "1 John 4:9-10"],
  "linguistic_insights": "The Greek word 'kosmos' translated as 'world' refers to humanity as a whole."
}
"""
        return prompt

    def _parse_llm_response(
        self, llm_output: str, response: StudyGuideResponse, request: StudyGuideRequest
    ) -> StudyGuideResponse:
        """
        Parses the LLM's JSON output and populates the StudyGuideResponse object.
        """
        try:
            match = re.search(r"\{.*\}", llm_output, re.DOTALL)
            if match:
                json_str = match.group(0)
            else:
                json_str = llm_output  # Assume the whole output is JSON if no explicit block found

            parsed_data = json.loads(json_str)

            response.title = parsed_data.get(
                "title",
                f"Study Guide on {request.topic or response.scripture_focus or 'Selected Scriptures'}",
            )
            response.introduction = parsed_data.get(
                "introduction", "No introduction provided."
            )
            response.estimated_duration = parsed_data.get("estimated_duration")

            # Transform sections to ensure they match the expected structure
            raw_sections = parsed_data.get("sections", [])
            transformed_sections = []
            for section in raw_sections:
                # Create proper StudyGuideSection objects with explicit null handling for lists
                scripture_refs = section.get("scripture_references")
                questions = section.get("questions")
                activities = section.get("activities")

                transformed_section = StudyGuideSection(
                    title=section.get("title", "Untitled Section"),
                    content=section.get("content", ""),
                    scripture_references=(
                        [] if scripture_refs is None else scripture_refs
                    ),
                    questions=[] if questions is None else questions,
                    activities=[] if activities is None else activities,
                )
                transformed_sections.append(transformed_section)

            # Now set sections using the transformed data
            response.sections = transformed_sections

            # Populate scripture_references from LLM if it's provided, otherwise keep what was determined earlier
            # This allows LLM to suggest scriptures for topic-based requests.
            llm_scripture_refs = parsed_data.get("scripture_references")

            # First, collect any references from the top-level scripture_references field
            collected_refs = set()
            if llm_scripture_refs is not None and isinstance(llm_scripture_refs, list):
                for ref in llm_scripture_refs:
                    if ref and isinstance(ref, str) and ref.strip():
                        collected_refs.add(ref.strip())

            # Also collect references from sections that might have been missed
            for section in transformed_sections:
                if section.scripture_references:
                    for ref in section.scripture_references:
                        if ref and isinstance(ref, str) and ref.strip():
                            collected_refs.add(ref.strip())

            # If we have references from the LLM response, use those
            if collected_refs:
                response.scripture_references = list(collected_refs)
            elif not response.scripture_references and request.topic:
                # If no initial refs and it was a topic request
                logger.warning(
                    f"LLM did not provide 'scripture_references' for topic-based request: {request.topic}"
                )

            response.historical_context = parsed_data.get(
                "historical_context"
            )  # Get key_themes with proper null handling
            key_themes = parsed_data.get("key_themes")
            response.key_themes = [] if key_themes is None else key_themes

            # Transform detailed_analysisto ensure it matches the expected structure
            raw_analyses = parsed_data.get("detailed_analysis", [])
            transformed_analyses = []
            for analysis in raw_analyses:
                # Create proper SectionAnalysis objects with explicit null handling for lists
                cross_refs = analysis.get("cross_references")

                transformed_analysis = SectionAnalysis(
                    section_title=analysis.get("section_title", "Untitled Analysis"),
                    commentary=analysis.get("commentary", "No analysis provided."),
                    cross_references=[] if cross_refs is None else cross_refs,
                    linguistic_insights=analysis.get("linguistic_insights"),
                )
                transformed_analyses.append(transformed_analysis)

            # Now set detailed_analysis using the transformed data
            response.detailed_analysis = transformed_analyses

            # Handle all list fields with proper null handling
            reflection_questions = parsed_data.get("reflection_questions")
            response.reflection_questions = (
                [] if reflection_questions is None else reflection_questions
            )

            application_points = parsed_data.get("application_points")
            response.application_points = (
                [] if application_points is None else application_points
            )

            response.conclusion = parsed_data.get(
                "conclusion", "No conclusion provided."
            )

            further_study = parsed_data.get("further_study")
            response.further_study = [] if further_study is None else further_study
            response.prayer_focus = parsed_data.get("prayer_focus")
            glossary = parsed_data.get("glossary")
            response.glossary = [] if glossary is None else glossary

            response.success = True  # Mark as success if parsing is successful

        except json.JSONDecodeError as e:
            logger.error(f"Failed to decode LLM JSON response: {e}")
            logger.error(f"LLM Response Content (first 500 chars): {llm_output[:500]}")
            response.success = False
            response.error_message = f"Invalid JSON response from LLM: {e}"
        except Exception as e:
            logger.error(
                f"An unexpected error occurred in _parse_llm_response: {e}",
                exc_info=True,
            )
            response.success = False
            response.error_message = (
                f"Unexpected error during LLM response parsing: {e}"
            )
        return response

    def _generate_cache_key(self, request: StudyGuideRequest) -> str:
        """Generates a unique cache key for a given study guide request."""
        key_parts = [
            request.topic or "no_topic",
            request.book or "no_book",
            str(request.chapter) if request.chapter else "no_chapter",
            request.verses or "no_verses",
            request.theme or "no_theme",
            request.audience_level,
            request.guide_length,
            str(request.include_historical_context),
            str(request.include_key_themes),
            str(request.include_reflection_questions),
            str(request.include_application_points),
            request.preferred_translation,
        ]
        return "studyguide:" + ":".join(key_parts)

    async def _fetch_user_profile_data(self, user_id: str) -> Optional[Dict[str, Any]]:
        """
        Fetches user preferences and reading history from UserProfileAgent.

        Args:
            user_id: The ID of the user

        Returns:
            Dictionary containing user preferences and history data, or None if not available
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

    async def _record_study_guide_usage(
        self, user_id: str, references: List[str], topic: Optional[str] = None
    ) -> bool:
        """
        Records study guide usage in the user's profile.

        Args:
            user_id: The ID of the user
            references: List of scripture references used in the study guide
            topic: Optional topic of the study guide

        Returns:
            True if successfully recorded, False otherwise
        """
        if not self.user_profile_agent or not user_id:
            logger.warning(
                "Cannot record study guide usage: UserProfileAgent not available or no user_id provided"
            )
            return False

        logger.debug(
            f"Recording study guide usage for user {user_id}. References: {references}, Topic: {topic}"
        )

        try:
            # If references list is empty and we have a topic, create a generic entry for the topic
            if not references and topic:
                logger.info(
                    f"No specific scripture references found for topic '{topic}'. Creating a generic entry."
                )
                reading_entry = ReadingEntry(
                    timestamp=datetime.now().isoformat(),
                    reference=f"Study Guide: {topic}",
                    duration_seconds=900,  # 15 minutes for a topical study
                    completed=True,
                    engagement_level=4,  # Higher engagement level for study guide content
                )

                reading_request = UserProfileRequest(
                    operation=ProfileOperationType.RECORD_READING,
                    user_id=user_id,
                    reading_entry=reading_entry,
                )

                reading_response = await self.user_profile_agent.execute(
                    reading_request
                )

                if not reading_response.success:
                    logger.warning(
                        f"Failed to record topic-based reading: {reading_response.error}"
                    )
                else:
                    logger.info(
                        f"Recorded topic-based study guide usage for user {user_id}: {topic}"
                    )
                    return True

            # Record each reference as a reading entry
            references_recorded = 0
            for reference in references:
                if not reference or len(reference.strip()) == 0:
                    logger.warning("Skipping empty reference")
                    continue

                # Create a reading entry for this reference
                reading_entry = ReadingEntry(
                    timestamp=datetime.now().isoformat(),
                    reference=reference,
                    # Study guides typically represent longer engagement
                    duration_seconds=600,  # Assume 10 minutes per reference as a default
                    completed=True,
                    engagement_level=4,  # Higher engagement level for study guide content
                )

                # Create a request to record the reading
                reading_request = UserProfileRequest(
                    operation=ProfileOperationType.RECORD_READING,
                    user_id=user_id,
                    reading_entry=reading_entry,
                )

                # Execute the request
                reading_response = await self.user_profile_agent.execute(
                    reading_request
                )

                if not reading_response.success:
                    logger.warning(
                        f"Failed to record reading for {reference}: {reading_response.error}"
                    )
                else:
                    references_recorded += 1

            if references_recorded > 0:
                logger.info(
                    f"Recorded study guide usage for user {user_id}: {references_recorded} references"
                )
                # Small delay to ensure Redis operations complete
                await asyncio.sleep(0.5)
                return True
            elif not references:
                logger.warning(f"No references to record for user {user_id}")
                return False
            else:
                logger.warning(f"Failed to record any references for user {user_id}")
                return False
        except Exception as e:
            logger.error(f"Error recording study guide usage: {e}", exc_info=True)
            return False

    async def cleanup(self):
        """Clean up resources, like closing cache connections."""
        logger.info("Cleaning up StudyGuideAgent resources...")
        if self.guide_cache:
            await self.guide_cache.close()  # This await is correct as CacheManager.close is async
            logger.info("Study guide cache closed.")

        # Clean up UserProfileAgent if initialized
        if self.user_profile_agent:
            try:
                await self.user_profile_agent.cleanup()
                logger.info("UserProfileAgent cleaned up")
            except Exception as e:
                logger.error(f"Error cleaning up UserProfileAgent: {e}")

        # No cleanup for scripture_agent as it should handle its own cleanup
        logger.info("StudyGuideAgent cleanup complete.")
