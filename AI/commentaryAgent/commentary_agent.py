"""
CommentaryAgent - Provides explanations and contextual insights for Bible verses.

This agent utilizes Llama 4 Scout via Groq to generate comprehensive commentary
on Bible verses, including historical context, theological significance,
cross-references, and practical applications.

Features Redis caching for improved performance and reduced API costs.
"""

import logging
from typing import Dict, List, Any, Optional
from pydantic import Field
import json
import re
from dotenv import load_dotenv

from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse
from utils.redis import CacheManager, RateLimiter
import groq
import os
import httpx
import sys

# Try to import ScriptureSearchAgent for better verse range handling
try:
    from scriptureSearchAgent.scripture_agent import (
        ScriptureSearchAgent,
        ScriptureSearchRequest,
    )

    SCRIPTURE_AGENT_AVAILABLE = True
except ImportError:
    SCRIPTURE_AGENT_AVAILABLE = False

# Configure logging specific to this agent
logger = logging.getLogger("agent.commentary")

# Load environment variables from .env file if present
# First check for local.env which should be used for local development
local_env_path = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "local.env"
)
env_path = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"
)

# Try loading local.env first, which should override any container settings in .env
if os.path.exists(local_env_path) and "DOCKER_CONTAINER" not in os.environ:
    load_dotenv(dotenv_path=local_env_path, override=True)
    logger.info(f"Loaded local environment variables from: {local_env_path}")
elif os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path, override=True)
    logger.info(f"Loaded environment variables from: {env_path}")
else:
    load_dotenv()
    logger.info("Attempted to load .env file from default locations")


# Define CommentaryAgent-specific request and response models
class CommentaryRequest(AgentRequest):
    """Request model for the CommentaryAgent"""

    # Verse identification - works for single or multiple verses
    # Examples: "John 3:16", "Genesis 1:1-3", "John 3:16, Romans 8:28"
    verse_reference: Optional[str] = None

    # Optional fields
    verse_id: Optional[str] = None  # e.g., "john.3.16" (book.chapter.verse)
    verse_text: Optional[str] = None  # The actual verse text if already available

    # Fields populated during processing based on parsed verse_reference
    parsed_verses: Optional[List[Dict[str, Any]]] = Field(
        default_factory=list,
        description="List of verse data dictionaries after parsing",
    )

    commentary_type: Optional[str] = Field(
        default="complete",
        description="Type of commentary needed: 'historical', 'theological', 'practical', or 'complete'",
    )
    user_preferences: Optional[Dict[str, Any]] = Field(
        default_factory=dict,
        description="User preferences for commentary style, denomination focus, etc.",
    )


class CommentaryResponse(AgentResponse):
    """Response model for the CommentaryAgent"""

    # Original reference as provided by the user
    original_reference: Optional[str] = None

    # Processed verses information
    verses: List[Dict[str, Any]] = Field(
        default_factory=list,
        description="List of processed verses with text and reference info",
    )

    # Integrated commentary fields (applies to all verses)
    historical_context: Optional[str] = None
    theological_significance: Optional[str] = None
    cross_references: Optional[List[Dict[str, str]]] = None
    practical_application: Optional[str] = None
    commentary_summary: str = Field(
        default="", description="A complete summary of the verse commentary"
    )

    # Individual commentaries for each verse
    individual_commentaries: Optional[List[Dict[str, Any]]] = Field(
        default=None,
        description="Individual commentaries for each verse when multiple verses are requested",
    )

    # Flag to indicate if this contains multiple verses (computed during processing)
    is_multi_verse: bool = Field(
        default=False,
        description="Flag indicating whether the response contains multiple verses",
    )


class CommentaryAgent(BaseAgent):
    """
    Agent for providing detailed commentary and explanations for Bible verses.

    The CommentaryAgent analyzes verse texts and generates insights including:
    - Historical context and setting
    - Theological meaning and significance
    - Cross-references to related passages
    - Practical applications for modern readers
    """

    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the CommentaryAgent with necessary resources.

        Args:
            config: Configuration options for the agent
        """
        # Set up default configuration
        config = config or {}
        if "use_caching" not in config:
            config["use_caching"] = True
        if "cache_ttl" not in config:
            config["cache_ttl"] = 86400 * 30  # 30 days for commentary cache by default

        super().__init__(name="CommentaryAgent", config=config)

        # Initialize Redis caching
        self.commentary_cache = CacheManager(
            namespace="commentary", default_ttl=86400 * 30
        )  # 30 days
        self.verse_cache = CacheManager(
            namespace="commentary_verses", default_ttl=86400 * 7
        )  # 7 days

        # Setup rate limiter for LLM API calls
        self.llm_rate_limiter = RateLimiter(
            namespace="llm", max_calls=100, period=60
        )  # 100 calls per minute

        # Initialize LLM client
        self.groq_client = groq.Client(
            api_key=os.environ["GROQ_API_KEY"]
        )  # Required environment variable

        # Get model name from config or environment variable
        if "model_name" in config:
            self.model_name = config["model_name"]
            logger.info(f"Using model specified in config: {self.model_name}")
        elif "COMMENTARY_AGENT_MODEL" in os.environ:
            self.model_name = os.environ["COMMENTARY_AGENT_MODEL"]
            logger.info(f"Using model from environment variable: {self.model_name}")
        else:
            # Default model if nothing else is specified
            self.model_name = "llama4-8b"
            logger.warning(
                f"No model specified in config or environment, using default: {self.model_name}"
            )

        # Initialize HTTP client for Bible API calls
        self.http_client = httpx.AsyncClient()
        self.bible_api_url = os.environ[
            "BIBLE_API_URL"
        ]  # Required environment variable

        # Initialize ScriptureSearchAgent if available (for better verse range handling)
        self.scripture_agent = None
        if SCRIPTURE_AGENT_AVAILABLE:
            try:
                self.scripture_agent = ScriptureSearchAgent(config=config)
                logger.info(
                    "Successfully initialized ScriptureSearchAgent for verse retrieval"
                )
            except Exception as e:
                logger.error(f"Failed to initialize ScriptureSearchAgent: {e}")

        logger.info("CommentaryAgent initialized successfully")

    async def close(self):
        """
        Close resources used by the agent.
        """
        await self.http_client.aclose()

        # Close ScriptureSearchAgent connection if it was used
        if self.scripture_agent and self.scripture_agent.db_pool:
            await self.scripture_agent.disconnect()

    def __del__(self):
        """
        Ensure resources are properly cleaned up.
        """
        import asyncio

        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                loop.create_task(self.close())
            else:
                loop.run_until_complete(self.close())
        except Exception:
            pass

    async def execute(self, request: CommentaryRequest) -> AgentResponse:
        """
        Execute the agent on a request.

        This method orchestrates the processing pipeline for a request:
        1. Validate the request
        2. Preprocess the request
        3. Process the request
        4. Postprocess the response

        Args:
            request: The request to process

        Returns:
            The processed response
        """
        # Validate the request
        if not await self.validate_request(request):
            logger.error("Request validation failed")
            return AgentResponse(
                success=False, error="Invalid request: missing required fields"
            )

        try:
            # Preprocess the request
            preprocessed_request = await self.preprocess(request)

            # Process the request
            response = await self.process(preprocessed_request)

            # Postprocess the response
            finalized_response = await self.postprocess(response)

            return finalized_response

        except Exception as e:
            logger.exception(f"Error executing agent: {str(e)}")
            return AgentResponse(
                success=False, error=f"Agent execution failed: {str(e)}"
            )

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
        # Convert AgentRequest to CommentaryRequest
        metadata = request.metadata or {}

        commentary_request = CommentaryRequest(
            request_id=request.request_id,
            user_id=request.user_id,
            query=request.query,
            metadata=request.metadata,
            verse_reference=metadata.get("verse_reference"),
            verse_text=request.query,  # Use query as verse_text
            commentary_type=metadata.get("commentary_type", "complete"),
        )

        # Pass verse_content through additional_context for multi-verse support
        verse_content = metadata.get("verse_content")
        if verse_content:
            commentary_request.additional_context = {"verse_content": verse_content}

        # Execute the commentary generation
        commentary_response = await self.execute(commentary_request)

        # Convert CommentaryResponse to AgentResponse
        # Use commentary_summary as the main content
        content = commentary_response.commentary_summary
        if not content and commentary_response.individual_commentaries:
            # If no summary but we have individual commentaries, combine them
            content = "\n\n".join(
                [
                    f"**{c.get('verse_reference', 'Verse')}:**\n{c.get('commentary', '')}"
                    for c in commentary_response.individual_commentaries
                ]
            )

        return AgentResponse(
            success=commentary_response.success,
            content=content,
            error=commentary_response.error,
        )

    async def cleanup(self):
        """Close all resources used by the agent."""
        try:
            await self.http_client.aclose()
            logger.info("CommentaryAgent resources cleaned up")
        except Exception as e:
            logger.error(f"Error closing HTTP client: {str(e)}")

    async def __aenter__(self):
        """Support for async context manager."""
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        """Cleanup resources when exiting async context manager."""
        await self.cleanup()

    async def validate_request(self, request: CommentaryRequest) -> bool:
        """
        Validate the commentary request.

        Ensures that sufficient information is provided to identify the verse(s).

        Args:
            request: The commentary request to validate

        Returns:
            True if valid, False otherwise
        """
        # Need at least one of verse_reference, verse_id, or verse_text
        if (
            not request.verse_reference
            and not request.verse_id
            and not request.verse_text
        ):
            logger.error("Request validation failed: No verse identification provided")
            return False

        # Validate commentary_type if provided
        valid_types = ["historical", "theological", "practical", "complete"]
        if request.commentary_type and request.commentary_type not in valid_types:
            logger.error(
                f"Request validation failed: Invalid commentary_type: {request.commentary_type}"
            )
            return False

        return True

    async def preprocess(self, request: CommentaryRequest) -> CommentaryRequest:
        """
        Preprocess the commentary request by fetching missing verse information.

        This method automatically detects if the verse_reference contains multiple
        verses (comma-separated or verse range) and fetches all necessary text.

        Args:
            request: The original request

        Returns:
            The preprocessed request with complete verse information
        """
        # Create a new HTTP client for each request to avoid "client already closed" errors
        self.http_client = httpx.AsyncClient()

        # Initialize parsed_verses list if it doesn't exist
        if not request.parsed_verses:
            request.parsed_verses = []

        # Check if frontend provided verse_content or verse_text directly - use it if available
        verse_content = getattr(request, "verse_content", None)
        verse_text = getattr(request, "verse_text", None)

        # Debug logging
        logger.info(
            f"Commentary agent received - verse_content: {verse_content}, verse_text: {verse_text}"
        )

        if not verse_content:
            verse_content = verse_text
        if not verse_content and getattr(request, "additional_context", None):
            verse_content = request.additional_context.get("verse_content")

        if verse_content:
            # If verse_content is provided, parse it directly instead of fetching from APIs
            request.parsed_verses = await self._parse_verse_content(
                verse_content, request.verse_reference
            )
            logger.info(
                f"Parsed {len(request.parsed_verses)} verses from provided verse_content"
            )
            return request

        # Priority: verse_reference > verse_id > verse_text
        if request.verse_reference:
            # This could be a single verse or multiple verses - the _fetch_verse_by_reference handles both
            try:
                result = await self._fetch_verse_by_reference(request.verse_reference)

                # If the result is a list, it means multiple verses were found
                if isinstance(result, list):
                    request.parsed_verses = result
                    logger.info(
                        f"Fetched {len(result)} verses from reference: {request.verse_reference}"
                    )
                else:
                    # Single verse result
                    request.parsed_verses = [result]

            except Exception as e:
                logger.error(
                    f"Failed to fetch verses by reference {request.verse_reference}: {str(e)}"
                )

        elif request.verse_id:
            # Fetch by verse ID
            try:
                verse_data = await self._fetch_verse_by_id(request.verse_id)
                if verse_data:
                    request.parsed_verses = [verse_data]
                    logger.info(
                        f"Successfully fetched verse text for verse_id: {request.verse_id}"
                    )
            except Exception as e:
                logger.error(
                    f"Failed to fetch verse text for verse_id {request.verse_id}: {str(e)}"
                )

        elif request.verse_text:
            # If only verse_text is provided (rare case), create a basic verse entry
            request.parsed_verses = [
                {
                    "id": None,
                    "text": request.verse_text,
                    "reference": "Unknown reference",
                }
            ]

        return request

    async def _parse_verse_content(
        self, verse_content: str, verse_reference: str = None
    ) -> List[Dict[str, Any]]:
        """
        Parse verse_content provided by the frontend into structured verse data.

        Args:
            verse_content: Raw verse content with numbered verses
            verse_reference: Original verse reference for context

        Returns:
            List of verse dictionaries with id, text, and reference
        """
        try:
            # Extract base reference (book and chapter) from verse_reference
            base_book_chapter = None
            if verse_reference:
                base_ref_match = re.match(r"^(.*?)(\d+):(\d+)", verse_reference)
                if base_ref_match:
                    base_book_chapter = (
                        f"{base_ref_match.group(1).strip()} {base_ref_match.group(2)}"
                    )

            # Split by double newlines to separate verses
            parts = [
                p.strip() for p in re.split(r"\n\s*\n", verse_content) if p.strip()
            ]
            parsed_verses = []

            for part in parts:
                # Skip instruction lines (lines that contain "provide", "commentary", etc.)
                if any(
                    word in part.lower()
                    for word in ["provide", "commentary", "label", "section", "example"]
                ):
                    continue

                # Extract verse number and text
                verse_match = re.match(r"^\s*(\d+)\.\s*(.*)", part, re.DOTALL)
                if verse_match:
                    verse_num = verse_match.group(1)
                    verse_text = verse_match.group(2).strip()

                    # Construct proper reference
                    if base_book_chapter:
                        reference = f"{base_book_chapter}:{verse_num}"
                    else:
                        reference = f"Verse {verse_num}"

                    parsed_verses.append(
                        {
                            "id": None,
                            "text": verse_text,
                            "reference": reference,
                        }
                    )

            logger.info(
                f"Successfully parsed {len(parsed_verses)} verses from verse_content"
            )

            # If no verses were parsed using the numbered pattern, treat the entire content as a single verse
            if not parsed_verses and verse_content.strip():
                logger.info(
                    "No numbered verses found, treating entire content as single verse"
                )
                parsed_verses = [
                    {
                        "id": None,
                        "text": verse_content.strip(),
                        "reference": verse_reference or "Selected Verse",
                    }
                ]
                logger.info(
                    f"Created single verse entry with {len(verse_content)} characters"
                )

            return parsed_verses

        except Exception as e:
            logger.error(f"Error parsing verse_content: {e}")
            # Fallback: treat entire content as single verse
            return [
                {
                    "id": None,
                    "text": verse_content,
                    "reference": verse_reference or "Unknown",
                }
            ]

    async def process(self, request: CommentaryRequest) -> CommentaryResponse:
        """
        Process the commentary request and generate a detailed verse commentary.

        Args:
            request: The preprocessed request with verse information

        Returns:
            Commentary response with various insights about the verse
        """
        try:
            # Initialize response
            response = CommentaryResponse(success=True)
            response.original_reference = request.verse_reference

            # Check if we have verses to process
            if not request.parsed_verses:
                return CommentaryResponse(
                    success=False,
                    error="Could not retrieve verse text from the provided information",
                    original_reference=request.verse_reference,
                )

            # Set multi-verse flag if we have multiple verses
            response.is_multi_verse = len(request.parsed_verses) > 1

            # Add verse data to response
            response.verses = request.parsed_verses.copy()

            # Determine commentary type
            commentary_type = request.commentary_type or "complete"

            # Extract texts and references for processing
            verse_texts = [v.get("text", "") for v in request.parsed_verses]
            verse_references = [v.get("reference", "") for v in request.parsed_verses]

            # Generate individual commentaries for each verse
            individual_commentaries = []
            for i, verse in enumerate(request.parsed_verses):
                if not verse.get("text"):
                    continue  # Skip verses with no text

                # Generate commentary for this specific verse
                commentary_data = await self._generate_commentary(
                    verse_text=verse.get("text", ""),
                    verse_reference=verse.get("reference", ""),
                    commentary_type=commentary_type,
                    user_preferences=request.user_preferences or {},
                )

                # Add to individual commentaries
                individual_commentaries.append(
                    {
                        "verse_id": verse.get("id"),
                        "verse_reference": verse.get("reference"),
                        "verse_text": verse.get("text", ""),
                        "historical_context": commentary_data.get("historical_context"),
                        "theological_significance": commentary_data.get(
                            "theological_significance"
                        ),
                        "cross_references": commentary_data.get("cross_references"),
                        "practical_application": commentary_data.get(
                            "practical_application"
                        ),
                        "commentary_summary": commentary_data.get("commentary_summary"),
                    }
                )

            # Save individual commentaries
            response.individual_commentaries = individual_commentaries

            # For multiple verses, generate an integrated commentary
            if response.is_multi_verse:
                # Generate an integrated commentary for all verses together
                integrated_commentary = await self._generate_integrated_commentary(
                    verse_texts=verse_texts,
                    verse_references=verse_references,
                    commentary_type=commentary_type,
                    user_preferences=request.user_preferences or {},
                )

                # Add integrated commentary elements to the response
                response.historical_context = integrated_commentary.get(
                    "historical_context"
                )
                response.theological_significance = integrated_commentary.get(
                    "theological_significance"
                )
                response.cross_references = integrated_commentary.get(
                    "cross_references"
                )
                response.practical_application = integrated_commentary.get(
                    "practical_application"
                )
                response.commentary_summary = integrated_commentary.get(
                    "commentary_summary"
                )
            else:
                # For a single verse, use the individual commentary
                if individual_commentaries:
                    single_commentary = individual_commentaries[0]
                    response.historical_context = single_commentary.get(
                        "historical_context"
                    )
                    response.theological_significance = single_commentary.get(
                        "theological_significance"
                    )
                    response.cross_references = single_commentary.get(
                        "cross_references"
                    )
                    response.practical_application = single_commentary.get(
                        "practical_application"
                    )
                    response.commentary_summary = single_commentary.get(
                        "commentary_summary"
                    )

            return response

        except Exception as e:
            logger.exception("Error generating commentary")
            return CommentaryResponse(
                success=False,
                error=f"Failed to generate commentary: {str(e)}",
                original_reference=request.verse_reference,
                verses=request.parsed_verses,
            )

    async def postprocess(self, response: CommentaryResponse) -> CommentaryResponse:
        """
        Perform final adjustments to the commentary response.

        This method ensures the response is properly formatted and consistent.

        Args:
            response: The raw commentary response

        Returns:
            The finalized commentary response
        """
        # If the request was unsuccessful, no need for postprocessing
        if not response.success:
            return response

        # Process cross_references in the main response
        if response.cross_references is not None and not isinstance(
            response.cross_references, list
        ):
            try:
                # Handle potential string representation of a list
                if isinstance(response.cross_references, str):
                    response.cross_references = json.loads(response.cross_references)
            except:
                # If parsing fails, set to empty list
                response.cross_references = []

        # Process individual commentaries' cross_references
        if response.individual_commentaries:
            for i, commentary in enumerate(response.individual_commentaries):
                if "cross_references" in commentary and not isinstance(
                    commentary["cross_references"], list
                ):
                    try:
                        if isinstance(commentary["cross_references"], str):
                            commentary["cross_references"] = json.loads(
                                commentary["cross_references"]
                            )
                    except:
                        commentary["cross_references"] = []

                response.individual_commentaries[i] = commentary

        # Add summary information if not present
        if not response.commentary_summary:
            # Build a summary from the verses
            if response.is_multi_verse:
                verse_count = len(response.verses)
                references = []
                for verse in response.verses:
                    if verse.get("reference"):
                        references.append(verse.get("reference"))

                if references:
                    response.commentary_summary = (
                        f"Commentary on {', '.join(references)}"
                    )
                else:
                    response.commentary_summary = f"Commentary on {verse_count} verses"
            elif response.verses:
                verse_ref = response.verses[0].get("reference", "Unknown verse")
                response.commentary_summary = f"Commentary on {verse_ref}"

        return response

    async def _fetch_verse_by_id(self, verse_id: str) -> Dict[str, Any]:
        """
        Fetch verse data from Bible API using verse ID.

        Args:
            verse_id: The ID of the verse to fetch (format: "book.chapter.verse")

        Returns:
            Dictionary with verse text and reference
        """
        try:
            # Parse the verse_id (e.g., "john.3.16" -> book="john", chapter=3, verse=16)
            parts = verse_id.split(".")
            if len(parts) != 3:
                logger.error(f"Invalid verse_id format: {verse_id}")
                return {"id": verse_id, "text": None, "reference": None}

            book_id = parts[0]  # e.g., "john" or "1_john"
            chapter_number = int(parts[1])
            verse_number = int(parts[2])

            # Convert book_id to book_name (replace underscores with spaces, capitalize)
            book_name = book_id.replace("_", " ").title()

            # Construct URL for the local Bible API format
            # Format: /books/:bookName/chapters/:chapterNumber/verses/:verseNumber
            url = f"{self.bible_api_url}/books/{book_name}/chapters/{chapter_number}/verses/{verse_number}"

            # Make API request - use the client directly without a context manager
            response = await self.http_client.get(url)
            response.raise_for_status()
            data = response.json().get("response", {})

            return {
                "id": verse_id,
                "text": data.get("text", ""),
                "reference": f"{book_name} {chapter_number}:{verse_number}",
            }
        except Exception as e:
            logger.error(f"Error fetching verse by ID: {str(e)}")
            return {"id": verse_id, "text": None, "reference": None}

    async def _fetch_verse_by_reference(
        self, reference: str
    ) -> Dict[str, Any] | List[Dict[str, Any]]:
        """
        Fetch verse data from Bible API using verse reference.

        If ScriptureSearchAgent is available, it will be used for better handling of verse ranges.
        Otherwise, falls back to using the Bible API.

        Args:
            reference: The reference of the verse to fetch (e.g., "John 3:16", "Psalm 23", "Genesis 1:1-3")

        Returns:
            Dictionary with verse text and ID for single verse or list of dictionaries for multiple verses
        """
        # Check verse cache first
        cache_key = f"verse:{reference}"
        cached_verse = self.verse_cache.get(cache_key)
        if cached_verse:
            logger.info(f"Cache hit for verse reference: {reference}")
            return cached_verse

        # Try to use ScriptureSearchAgent first for better verse range handling
        if self.scripture_agent is not None:
            try:
                # Connect to database if not already connected
                if not self.scripture_agent.db_pool:
                    await self.scripture_agent.connect()

                # Check if the reference contains commas (multiple separate verses)
                if "," in reference:
                    verse_references = [ref.strip() for ref in reference.split(",")]
                    results = []
                    for ref in verse_references:
                        # Use ScriptureSearchAgent to fetch each reference
                        verses = await self.scripture_agent.get_verses_by_reference(
                            ref, "KJV"
                        )
                        if verses:
                            # Format the verses to match our expected format
                            for verse in verses:
                                formatted_verse = {
                                    "id": verse["id"],
                                    "text": verse["text"],
                                    "reference": verse["reference"],
                                }
                                results.append(formatted_verse)

                    logger.info(
                        f"Using ScriptureSearchAgent: Fetched {len(results)} verses for comma-separated reference"
                    )
                    # Cache the results
                    self.verse_cache.set(cache_key, results)
                    return results
                else:
                    # Use ScriptureSearchAgent for a single reference (could be range or single verse)
                    verses = await self.scripture_agent.get_verses_by_reference(
                        reference, "KJV"
                    )
                    if verses:
                        # Format the verses to match our expected format
                        results = []
                        for verse in verses:
                            formatted_verse = {
                                "id": verse["id"],
                                "text": verse["text"],
                                "reference": verse["reference"],
                            }
                            results.append(formatted_verse)

                        logger.info(
                            f"Using ScriptureSearchAgent: Fetched {len(results)} verses for reference {reference}"
                        )

                        # If it's a single verse, return just the dictionary instead of a list
                        if len(results) == 1 and not (
                            "-" in reference or "," in reference
                        ):
                            self.verse_cache.set(cache_key, results[0])
                            return results[0]

                        # Cache the results
                        self.verse_cache.set(cache_key, results)
                        return results

            except Exception as e:
                logger.error(
                    f"Error using ScriptureSearchAgent for reference {reference}: {str(e)}"
                )
                logger.info("Falling back to Bible API for verse retrieval")
                # Continue with the existing implementation as fallback

        # Fallback to using Bible API directly
        try:
            # Check if the reference contains commas (multiple separate verses)
            if "," in reference:
                verse_references = [ref.strip() for ref in reference.split(",")]
                results = []
                for ref in verse_references:
                    verse_data = await self._fetch_verse_by_reference(ref)
                    if isinstance(
                        verse_data, list
                    ):  # If it returns a list (range of verses)
                        results.extend(verse_data)
                    else:
                        results.append(verse_data)
                # Cache the results
                self.verse_cache.set(cache_key, results)
                return results

            # Pattern 1: Book Chapter:Verse-Verse (range of verses, e.g., "Genesis 1:1-3")
            match = re.match(r"(\d*\s*[A-Za-z]+)\s*(\d+):(\d+)-(\d+)", reference)
            if match:
                book_name = match.group(1).strip()
                chapter_number = int(match.group(2))
                start_verse = int(match.group(3))
                end_verse = int(match.group(4))

                # Validate verse range
                if end_verse < start_verse:
                    logger.error(f"Invalid verse range: {start_verse}-{end_verse}")
                    return {"id": None, "text": None, "reference": reference}

                # Fetch each verse in the range
                verses = []
                for verse_number in range(start_verse, end_verse + 1):
                    verse_data = await self._fetch_specific_verse(
                        book_name, chapter_number, verse_number
                    )
                    verses.append(verse_data)

                logger.info(
                    f"Fetched {len(verses)} verses for range reference: {reference}"
                )
                # Cache the results
                self.verse_cache.set(cache_key, verses)
                return verses

            # Pattern 2: Book Chapter:Verse (e.g., "John 3:16")
            match = re.match(r"(\d*\s*[A-Za-z]+)\s*(\d+):(\d+)", reference)
            if match:
                book_name = match.group(1).strip()  # e.g., "John" or "1 John"
                chapter_number = int(match.group(2))  # e.g., 3
                verse_number = int(match.group(3))  # e.g., 16

                result = await self._fetch_specific_verse(
                    book_name, chapter_number, verse_number
                )
                # Cache the result
                self.verse_cache.set(cache_key, result)
                return result

            # Pattern 3: Book Chapter (e.g., "Psalm 23") - return first verse of the chapter
            match = re.match(r"(\d*\s*[A-Za-z]+)\s*(\d+)$", reference)
            if match:
                book_name = match.group(1).strip()
                chapter_number = int(match.group(2))
                verse_number = 1  # Default to first verse

                logger.info(
                    f"Reference '{reference}' interpreted as chapter; fetching verse {book_name} {chapter_number}:{verse_number}"
                )
                result = await self._fetch_specific_verse(
                    book_name, chapter_number, verse_number
                )
                # Cache the result
                self.verse_cache.set(cache_key, result)
                return result

            # If we still couldn't parse the reference, log an error
            logger.error(f"Could not parse verse reference: {reference}")
            return {"id": None, "text": None, "reference": reference}
        except Exception as e:
            logger.error(f"Error fetching verse by reference: {str(e)}")
            return {"id": None, "text": None, "reference": reference}

    async def _fetch_specific_verse(
        self, book_name: str, chapter_number: int, verse_number: int
    ) -> Dict[str, Any]:
        """
        Helper method to fetch a specific verse from the Bible API.

        Args:
            book_name: The name of the book
            chapter_number: The chapter number
            verse_number: The verse number

        Returns:
            Dictionary with verse ID, text, and reference
        """
        # Check verse cache first
        cache_key = f"specific:{book_name.lower()}:{chapter_number}:{verse_number}"
        cached_verse = self.verse_cache.get(cache_key)
        if cached_verse:
            logger.info(
                f"Cache hit for specific verse: {book_name} {chapter_number}:{verse_number}"
            )
            return cached_verse

        try:
            # Construct URL for the local Bible API format
            # Format: /books/:bookName/chapters/:chapterNumber/verses/:verseNumber
            url = f"{self.bible_api_url}/books/{book_name}/chapters/{chapter_number}/verses/{verse_number}"

            # Make API request - use the client directly without a context manager
            response = await self.http_client.get(url)
            response.raise_for_status()
            data = response.json().get("response", {})

            # Generate a verse ID in the format "book.chapter.verse"
            # Convert spaces to underscores and make lowercase
            book_id = book_name.lower().replace(" ", "_")
            verse_id = f"{book_id}.{chapter_number}.{verse_number}"

            result = {
                "id": verse_id,
                "text": data.get("text", ""),
                "reference": f"{book_name} {chapter_number}:{verse_number}",
            }

            # Cache the result
            self.verse_cache.set(cache_key, result)

            return result
        except Exception as e:
            logger.error(f"Error fetching specific verse: {str(e)}")
            result = {
                "id": f"{book_name.lower().replace(' ', '_')}.{chapter_number}.{verse_number}",
                "text": None,
                "reference": f"{book_name} {chapter_number}:{verse_number}",
            }
            return result

    async def _generate_commentary(
        self,
        verse_text: str,
        verse_reference: str = None,
        commentary_type: str = "complete",
        user_preferences: Dict[str, Any] = None,
    ) -> Dict[str, Any]:
        """
        Generate commentary for a single Bible verse using the LLM.

        Args:
            verse_text: The text of the Bible verse
            verse_reference: The reference of the verse (e.g., "John 3:16")
            commentary_type: The type of commentary to generate
            user_preferences: User preferences for commentary generation

        Returns:
            Dictionary with commentary components
        """
        # Check cache first
        cache_key = f"{verse_reference}:{commentary_type}"
        if user_preferences and user_preferences.get("denomination"):
            cache_key += f":{user_preferences['denomination']}"

        cached_commentary = self.commentary_cache.get(cache_key)
        if cached_commentary:
            logger.info(f"Cache hit for commentary on {verse_reference}")
            return cached_commentary

        # Check API rate limits
        user_id = (
            user_preferences.get("user_id", "anonymous")
            if user_preferences
            else "anonymous"
        )
        if not self.llm_rate_limiter.check_rate_limit(user_id):
            logger.warning(f"Rate limit exceeded for user {user_id}")
            raise Exception(
                "Commentary generation rate limit exceeded. Please try again shortly."
            )

        # Prepare system prompt based on commentary type and user preferences
        denomination = user_preferences.get("denomination", "non-denominational")
        system_prompt = self._create_system_prompt(commentary_type, denomination)

        # Create function calling schema based on commentary type
        function_schema = self._create_function_schema(commentary_type)

        # Create the user prompt with verse information
        user_prompt = f"Provide commentary for this Bible verse: {verse_reference or ''}\n\n{verse_text}"

        # Call the LLM
        try:
            # Log the model being used
            logger.info(f"Making API call using model: {self.model_name}")

            completion = self.groq_client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                tools=function_schema,
                tool_choice={
                    "type": "function",
                    "function": {"name": function_schema[0]["function"]["name"]},
                },
                temperature=0.2,  # Lower temperature for more factual responses
                max_tokens=2000,
            )

            # Log raw tool call objects for debugging (helps determine if the LLM
            # returned per-verse JSON or collapsed output focusing on first verse)
            try:
                logger.debug(
                    "LLM completion (choices[0].message): %s",
                    getattr(
                        completion.choices[0].message,
                        "__dict__",
                        str(completion.choices[0].message),
                    ),
                )
            except Exception:
                logger.debug("LLM completion object logging skipped - non-serializable")

            # Extract the function call result
            function_call_json = (
                completion.choices[0].message.tool_calls[0].function.arguments
            )

            # Log the raw JSON string returned by the model for inspection
            logger.debug(
                "LLM function_call_json for verse %s: %s",
                verse_reference,
                function_call_json,
            )

            # Convert to Python dictionary
            result = json.loads(function_call_json)

            # Post-process cross_references if they exist
            if "cross_references" in result and isinstance(
                result["cross_references"], list
            ):
                # Ensure each cross reference has the expected structure
                processed_refs = []
                for ref in result["cross_references"]:
                    if (
                        isinstance(ref, dict)
                        and "reference" in ref
                        and "relevance" in ref
                    ):
                        processed_refs.append(ref)
                    elif isinstance(ref, str):
                        # Convert simple string references to the expected structure
                        processed_refs.append(
                            {"reference": ref, "relevance": "Related verse"}
                        )

                result["cross_references"] = processed_refs

            # Add a complete commentary summary if this isn't already a complete commentary
            if commentary_type != "complete":
                # Generate the summary from the components we have
                summary_parts = []
                if "historical_context" in result:
                    summary_parts.append(
                        f"Historical Context: {result['historical_context']}"
                    )
                if "theological_significance" in result:
                    summary_parts.append(
                        f"Theological Significance: {result['theological_significance']}"
                    )
                if "practical_application" in result:
                    summary_parts.append(
                        f"Practical Application: {result['practical_application']}"
                    )

                result["commentary_summary"] = "\n\n".join(summary_parts)

            # Cache the result before returning
            self.commentary_cache.set(cache_key, result)

            return result

        except Exception as e:
            logger.exception(f"Error calling LLM for commentary: {str(e)}")
            raise

    async def _generate_integrated_commentary(
        self,
        verse_texts: List[str],
        verse_references: List[str] = None,
        commentary_type: str = "complete",
        user_preferences: Dict[str, Any] = None,
    ) -> Dict[str, Any]:
        """
        Generate an integrated commentary for multiple Bible verses using the LLM.

        Args:
            verse_texts: List of verse texts
            verse_references: List of verse references
            commentary_type: Type of commentary to generate
            user_preferences: User preferences for commentary

        Returns:
            Dictionary with integrated commentary components
        """
        # Create a cache key from the references and commentary type
        if verse_references:
            references_str = ",".join(sorted(verse_references))
        else:
            # Use a hash of the verse texts if no references
            references_str = str(hash(tuple(sorted(verse_texts))))

        cache_key = f"integrated:{references_str}:{commentary_type}"
        if user_preferences and user_preferences.get("denomination"):
            cache_key += f":{user_preferences['denomination']}"

        cached_commentary = self.commentary_cache.get(cache_key)
        if cached_commentary:
            logger.info(f"Cache hit for integrated commentary on {references_str}")
            return cached_commentary

        # Check API rate limits
        user_id = (
            user_preferences.get("user_id", "anonymous")
            if user_preferences
            else "anonymous"
        )
        if not self.llm_rate_limiter.check_rate_limit(user_id):
            logger.warning(f"Rate limit exceeded for user {user_id}")
            raise Exception(
                "Commentary generation rate limit exceeded. Please try again shortly."
            )

        # Prepare system prompt based on commentary type and user preferences
        denomination = user_preferences.get("denomination", "non-denominational")

        # Create a special system prompt for multi-verse commentary
        base_prompt = (
            "You are a biblical scholar and commentator specialized in providing insightful, "
            f"accurate, and {denomination}-friendly commentary on Scripture. "
            "You're now tasked with analyzing MULTIPLE VERSES TOGETHER as a cohesive passage. "
            "Your analysis should be scholarly yet accessible, considering how these verses "
            "relate to each other and the broader scriptural context."
        )

        type_specific = {
            "historical": (
                "Focus primarily on the historical context, cultural background, "
                "and setting of these verses. Analyze how they fit together and "
                "what historical elements unite them."
            ),
            "theological": (
                "Focus primarily on the theological concepts and doctrinal significance "
                "of these verses together. Analyze what theological themes emerge "
                "when these verses are considered as a unit."
            ),
            "practical": (
                "Focus primarily on practical applications and life lessons from "
                "these verses considered together. Provide guidance on how this passage "
                "can be applied holistically in contemporary contexts."
            ),
            "complete": (
                "Provide a comprehensive commentary integrating these verses, including "
                "historical context, theological significance, cross-references to other relevant "
                "passages, and practical applications for contemporary readers. Analyze both the "
                "individual meanings and the unified message of these verses."
            ),
        }

        system_prompt = (
            base_prompt
            + " "
            + type_specific.get(commentary_type, type_specific["complete"])
        )

        # Create function calling schema based on commentary type
        function_schema = self._create_multi_verse_function_schema(commentary_type)

        # Create the user prompt with verse information
        verse_content = ""
        for i, (ref, text) in enumerate(
            zip(verse_references or [""] * len(verse_texts), verse_texts)
        ):
            verse_content += f"{ref or f'Verse {i+1}'}: {text}\n\n"

        user_prompt = f"Provide an integrated commentary for these Bible verses considered as a cohesive passage:\n\n{verse_content}"

        # Call the LLM
        try:
            # Log the model being used
            logger.info(f"Making API call using model: {self.model_name}")

            completion = self.groq_client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                tools=function_schema,
                tool_choice={
                    "type": "function",
                    "function": {"name": function_schema[0]["function"]["name"]},
                },
                temperature=0.2,  # Lower temperature for more factual responses
                max_tokens=2500,  # Larger token limit for multi-verse commentary
            )

            # Log raw tool call objects for debugging multi-verse responses
            try:
                logger.debug(
                    "LLM completion (multi-verse) message: %s",
                    getattr(
                        completion.choices[0].message,
                        "__dict__",
                        str(completion.choices[0].message),
                    ),
                )
            except Exception:
                logger.debug(
                    "LLM multi-verse completion object logging skipped - non-serializable"
                )

            # Extract the function call result
            function_call_json = (
                completion.choices[0].message.tool_calls[0].function.arguments
            )

            # Log the raw JSON string returned by the model for inspection (include refs)
            logger.debug(
                "LLM function_call_json for refs %s: %s",
                references_str,
                function_call_json,
            )

            # Convert to Python dictionary
            result = json.loads(function_call_json)

            # Post-process cross_references if they exist
            if "cross_references" in result and isinstance(
                result["cross_references"], list
            ):
                # Ensure each cross reference has the expected structure
                processed_refs = []
                for ref in result["cross_references"]:
                    if (
                        isinstance(ref, dict)
                        and "reference" in ref
                        and "relevance" in ref
                    ):
                        processed_refs.append(ref)
                    elif isinstance(ref, str):
                        # Convert simple string references to the expected structure
                        processed_refs.append(
                            {"reference": ref, "relevance": "Related verse"}
                        )

                result["cross_references"] = processed_refs

            # Add a complete commentary summary if this isn't already a complete commentary
            if commentary_type != "complete":
                # Generate the summary from the components we have
                summary_parts = []
                summary_parts.append(
                    f"Integrated Commentary on {len(verse_texts)} Verses:\n"
                )
                if "historical_context" in result:
                    summary_parts.append(
                        f"Historical Context: {result['historical_context']}"
                    )
                if "theological_significance" in result:
                    summary_parts.append(
                        f"Theological Significance: {result['theological_significance']}"
                    )
                if "practical_application" in result:
                    summary_parts.append(
                        f"Practical Application: {result['practical_application']}"
                    )

                result["commentary_summary"] = "\n\n".join(summary_parts)

            # Cache the result before returning
            self.commentary_cache.set(cache_key, result)

            return result

        except Exception as e:
            logger.exception(f"Error calling LLM for multi-verse commentary: {str(e)}")
            raise

    def _create_multi_verse_function_schema(
        self, commentary_type: str
    ) -> List[Dict[str, Any]]:
        """
        Create the function schema for LLM function calling for multi-verse commentary.

        Args:
            commentary_type: The type of commentary to generate

        Returns:
            A function schema definition for the LLM
        """
        # Base properties that all function schemas will have
        base_properties = {
            "passage_overview": {
                "type": "string",
                "description": "A brief overview of the verses as a cohesive passage",
            }
        }

        # Type-specific properties
        type_properties = {
            "historical": {
                "historical_context": {
                    "type": "string",
                    "description": "Historical background, setting, cultural context, and significance of these verses as a unit",
                }
            },
            "theological": {
                "theological_significance": {
                    "type": "string",
                    "description": "Theological meaning, doctrinal implications, and spiritual significance of these verses together",
                }
            },
            "practical": {
                "practical_application": {
                    "type": "string",
                    "description": "Practical insights, life applications, and ways to apply these verses together in contemporary contexts",
                }
            },
            "complete": {
                "historical_context": {
                    "type": "string",
                    "description": "Historical background, setting, cultural context, and significance of these verses as a unit",
                },
                "theological_significance": {
                    "type": "string",
                    "description": "Theological meaning, doctrinal implications, and spiritual significance of these verses together",
                },
                "cross_references": {
                    "type": "array",
                    "description": "Other Bible passages that relate to or illuminate these verses",
                    "items": {
                        "type": "object",
                        "properties": {
                            "reference": {
                                "type": "string",
                                "description": "The Bible reference (e.g., 'John 1:1')",
                            },
                            "relevance": {
                                "type": "string",
                                "description": "How this reference relates to the main verses",
                            },
                        },
                    },
                },
                "practical_application": {
                    "type": "string",
                    "description": "Practical insights, life applications, and ways to apply these verses together in contemporary contexts",
                },
                "commentary_summary": {
                    "type": "string",
                    "description": "A comprehensive summary integrating all aspects of the commentary on these verses as a unit",
                },
            },
        }

        # Combine base properties with type-specific ones
        properties = {
            **base_properties,
            **type_properties.get(commentary_type, type_properties["complete"]),
        }

        # Define required properties
        required = ["passage_overview"]
        if commentary_type == "historical":
            required.append("historical_context")
        elif commentary_type == "theological":
            required.append("theological_significance")
        elif commentary_type == "practical":
            required.append("practical_application")
        elif commentary_type == "complete":
            required.extend(
                [
                    "historical_context",
                    "theological_significance",
                    "cross_references",
                    "practical_application",
                    "commentary_summary",
                ]
            )

        # Create the schema
        return [
            {
                "type": "function",
                "function": {
                    "name": f"generate_integrated_{commentary_type}_commentary",
                    "description": f"Generate integrated {commentary_type} commentary for multiple Bible verses as a cohesive passage",
                    "parameters": {
                        "type": "object",
                        "properties": properties,
                        "required": required,
                    },
                },
            }
        ]

    def _create_system_prompt(self, commentary_type: str, denomination: str) -> str:
        """
        Create an appropriate system prompt based on commentary type and denomination.

        Args:
            commentary_type: The type of commentary to generate
            denomination: The user's denomination preference

        Returns:
            A system prompt for the LLM
        """
        base_prompt = (
            "You are a biblical scholar and commentator specialized in providing insightful, "
            f"accurate, and {denomination}-friendly commentary on Bible verses. "
            "Your analysis should be scholarly yet accessible, backed by historical and "
            "theological research."
        )

        type_specific = {
            "historical": (
                "Focus primarily on the historical context, cultural background, "
                "authorship, and setting of the passage. Include relevant archaeological "
                "findings and historical events that illuminate the text."
            ),
            "theological": (
                "Focus primarily on theological concepts, doctrinal significance, "
                "and how this passage relates to broader biblical themes. "
                "Include how different Christian traditions have understood this text."
            ),
            "practical": (
                "Focus primarily on practical applications, life lessons, and "
                "how this verse can be applied in contemporary contexts. "
                "Include examples and suggestions for spiritual growth based on this text."
            ),
            "complete": (
                "Provide a comprehensive commentary including historical context, "
                "theological significance, cross-references to other relevant passages, "
                "and practical applications for contemporary readers."
            ),
        }

        return (
            base_prompt
            + " "
            + type_specific.get(commentary_type, type_specific["complete"])
        )

    def _create_function_schema(self, commentary_type: str) -> List[Dict[str, Any]]:
        """
        Create the function schema for LLM function calling based on commentary type.

        Args:
            commentary_type: The type of commentary to generate

        Returns:
            A function schema definition for the LLM
        """
        # Base properties that all function schemas will have
        base_properties = {
            "verse_reference": {
                "type": "string",
                "description": "The reference of the verse being commented on",
            }
        }

        # Type-specific properties
        type_properties = {
            "historical": {
                "historical_context": {
                    "type": "string",
                    "description": "Historical background, setting, cultural context, and original audience of the verse",
                }
            },
            "theological": {
                "theological_significance": {
                    "type": "string",
                    "description": "Theological meaning, doctrinal implications, and spiritual significance of the verse",
                }
            },
            "practical": {
                "practical_application": {
                    "type": "string",
                    "description": "Practical insights, life applications, and ways to apply this verse in contemporary contexts",
                }
            },
            "complete": {
                "historical_context": {
                    "type": "string",
                    "description": "Historical background, setting, cultural context, and original audience of the verse",
                },
                "theological_significance": {
                    "type": "string",
                    "description": "Theological meaning, doctrinal implications, and spiritual significance of the verse",
                },
                "cross_references": {
                    "type": "array",
                    "description": "Other Bible passages that relate to or illuminate this verse",
                    "items": {
                        "type": "object",
                        "properties": {
                            "reference": {
                                "type": "string",
                                "description": "The Bible reference (e.g., 'John 1:1')",
                            },
                            "relevance": {
                                "type": "string",
                                "description": "How this reference relates to the main verse",
                            },
                        },
                    },
                },
                "practical_application": {
                    "type": "string",
                    "description": "Practical insights, life applications, and ways to apply this verse in contemporary contexts",
                },
                "commentary_summary": {
                    "type": "string",
                    "description": "A comprehensive summary integrating all aspects of the commentary",
                },
            },
        }

        # Combine base properties with type-specific ones
        properties = {
            **base_properties,
            **type_properties.get(commentary_type, type_properties["complete"]),
        }

        # Define required properties
        required = ["verse_reference"]
        if commentary_type == "historical":
            required.append("historical_context")
        elif commentary_type == "theological":
            required.append("theological_significance")
        elif commentary_type == "practical":
            required.append("practical_application")
        elif commentary_type == "complete":
            required.extend(
                [
                    "historical_context",
                    "theological_significance",
                    "cross_references",
                    "practical_application",
                    "commentary_summary",
                ]
            )

        # Create the schema
        return [
            {
                "type": "function",
                "function": {
                    "name": f"generate_{commentary_type}_commentary",
                    "description": f"Generate {commentary_type} commentary for a Bible verse",
                    "parameters": {
                        "type": "object",
                        "properties": properties,
                        "required": required,
                    },
                },
            }
        ]
