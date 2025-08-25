# filepath: /Users/zoro/Desktop/JR/Projects/Comforter/AI/scriptureSearchAgent/scripture_agent.py
"""
ScriptureSearchAgent - Handles Bible search queries using PostgreSQL full-text search.

This agent provides powerful Bible verse search capabilities via:
1. PostgreSQL full-text search using tsvector for keyword and phrase matching
2. Vector-based semantic search for meaning-based similarity matching
3. Support for various search parameters including books, chapters, and topics
4. Redis caching for improved performance on frequently accessed verses
"""

import logging
import os
import re
import sys
from typing import Dict, List, Any, Optional, Union
import json
import asyncpg
import numpy as np
from pydantic import Field, BaseModel
from dotenv import load_dotenv
from datetime import datetime
from datetime import datetime

# Add the parent directory to sys.path to import the baseAgent module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import Redis utilities
from utils.redis import CacheManager, RateLimiter

# Optional imports - will be handled gracefully if not available
try:
    from qdrant_client import QdrantClient
    from sentence_transformers import SentenceTransformer

    VECTOR_SEARCH_AVAILABLE = True
except ImportError:
    VECTOR_SEARCH_AVAILABLE = False

# Import base agent classes
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Import user profile agent for personalization if available
try:
    from userProfileAgent import (
        UserProfileAgent,
        UserProfileRequest,
        UserProfileResponse,
        ProfileOperationType,
        UserPreferences,
        ReadingEntry,
    )

    USER_PROFILE_AGENT_AVAILABLE = True
except ImportError:
    USER_PROFILE_AGENT_AVAILABLE = False

# Configure logging specific to this agent
logger = logging.getLogger("agent.scripture_search")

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


class SearchParameters(BaseModel):
    """Parameters for scripture search queries"""

    keywords: Optional[str] = None
    phrase: Optional[str] = None
    book: Optional[Union[str, List[str]]] = None
    chapter: Optional[Union[int, List[int]]] = None
    verse: Optional[Union[int, List[int]]] = None
    topic: Optional[Union[str, List[str]]] = None
    semantic_query: Optional[str] = None
    translation: Optional[str] = None  # Bible version (KJV, ASV, BSB)
    limit: int = 10
    offset: int = 0


class ScriptureSearchRequest(AgentRequest):
    """Request model for the ScriptureSearchAgent"""

    # Raw query string from the user
    query: str = Field(..., description="The user's search query")

    # Search parameters (to be populated during preprocessing)
    search_params: Optional[SearchParameters] = None

    # User identification for personalization
    user_id: Optional[str] = None  # User ID for fetching profile data

    # User preferences that might affect search results
    user_preferences: Dict[str, Any] = Field(
        default_factory=dict,
        description="User preferences for translation, result format, etc.",
    )


class ScriptureVerse(BaseModel):
    """Model representing a single Bible verse"""

    id: str
    reference: str
    text: str
    book: str
    chapter: int
    verse: int
    translation: str
    rank: Optional[float] = None
    similarity: Optional[float] = None


class ScriptureSearchResponse(AgentResponse):
    """Response model for the ScriptureSearchAgent"""

    # The original query that was processed
    original_query: str

    # The interpreted search parameters
    search_parameters: Dict[str, Any] = Field(
        default_factory=dict,
        description="The interpreted search parameters from the user's query",
    )

    # The search results
    verses: List[ScriptureVerse] = Field(
        default_factory=list, description="The matching verses from the search"
    )

    # Pagination information
    total_results: int = 0
    page: int = 1
    total_pages: int = 1

    # Search metadata
    search_type: str = Field(
        default="text",
        description="The type of search performed: 'text', 'vector', or 'hybrid'",
    )


class ScriptureSearchAgent(BaseAgent):
    """
    Agent for searching Bible verses using PostgreSQL full-text search and vector search.

    This agent handles:
    - Keyword and phrase searches using PostgreSQL tsvector
    - Semantic searches using vector embeddings
    - Hybrid searches combining both approaches
    - Filtering by book, chapter, verse, or topic
    """

    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the ScriptureSearchAgent with database connections.

        Args:
            config: Configuration options for the agent
        """
        # Initialize with Redis caching enabled by default
        config = config or {}
        if "use_caching" not in config:
            config["use_caching"] = True
        if "cache_ttl" not in config:
            config["cache_ttl"] = 86400 * 7  # Default to 7 days cache for Bible verses

        super().__init__(name="ScriptureSearchAgent", config=config)

        # Set up default configuration if none provided
        self.config = config or {}

        # Initialize specific caches for different types of Bible data
        self.reference_cache = CacheManager(
            namespace="verse_references", default_ttl=86400 * 30
        )  # 30 days
        self.book_info_cache = CacheManager(
            namespace="bible_book_info", default_ttl=86400 * 60
        )  # 60 days

        # Setup rate limiter specifically for API-intensive operations
        self.search_rate_limiter = RateLimiter(
            namespace="bible_search", max_calls=20, period=60
        )

        # Database connection configuration - first check if provided in config or get from env variables
        self.db_config = self.config.get("db_config", {}) or {
            "host": os.environ["PG_HOST"],  # Required environment variable
            "port": os.environ["PG_PORT"],  # Required environment variable
            "user": os.environ["PG_USER"],  # Required environment variable
            "password": os.environ["PG_PASSWORD"],  # Required environment variable
            "database": os.environ["PG_DATABASE"],  # Required environment variable
        }

        # Initialize database pool as None (will be created in connect method)
        self.db_pool = None

        # Vector search components (will be set in _init_embedding_model)
        self.vector_client = None
        self.embedding_model = None
        self.vector_collection = None
        self.vector_search_available = VECTOR_SEARCH_AVAILABLE

        # Initialize embedding model (will be used for vector search)
        self._init_embedding_model()

        # Initialize user profile agent if available
        self.user_profile_agent = None
        if USER_PROFILE_AGENT_AVAILABLE:
            try:
                self.user_profile_agent = UserProfileAgent(config=self.config)
                self.logger.info("Successfully initialized UserProfileAgent")
            except Exception as e:
                self.logger.error(f"Failed to initialize UserProfileAgent: {e}")

        # Initialize Redis cache manager with proper namespace
        self.cache_manager = CacheManager(
            namespace="scripture_search", default_ttl=86400 * 7
        )  # 7 days cache

        logger.info(
            f"ScriptureSearchAgent initialized successfully. Vector search enabled: {self.vector_search_available}"
        )

    def _init_embedding_model(self):
        """
        Initialize the embedding model for semantic search.

        Sets up the connection to the vector database (Qdrant) and
        initializes the embedding model client.
        """
        try:
            # Import Qdrant client for vector search
            from qdrant_client import QdrantClient
            from sentence_transformers import SentenceTransformer

            # Initialize Qdrant client for vector database
            qdrant_url = os.environ["VECTOR_DB_URL"]  # Required environment variable
            try:
                self.vector_client = QdrantClient(
                    url=qdrant_url, timeout=5.0
                )  # Increased timeout

                # Test the connection
                self.vector_client.get_collections()

                # Set the collection name for bible verses from environment variable
                self.vector_collection = os.environ["VECTOR_COLLECTION"]
                self.vector_search_available = (
                    True  # Explicitly set to True only if connection works
                )
                logger.info(f"Connected to vector database at {qdrant_url}")
            except Exception as e:
                logger.warning(f"Failed to connect to vector database: {str(e)}")
                logger.warning("Vector search will be disabled")
                self.vector_client = None
                self.vector_collection = None
                self.vector_search_available = (
                    False  # Explicitly set to False on failure
                )

            # Initialize the embedding model (even without vector DB, we can still prepare embeddings)
            # Using sentence-transformers for generating embeddings
            # This model works well for religious/theological text
            model_name = self.config.get("embedding_model", "all-MiniLM-L6-v2")
            self.embedding_model = SentenceTransformer(model_name)

            logger.info(f"Embedding model '{model_name}' initialized")

        except ImportError:
            logger.warning(
                "Qdrant or SentenceTransformer not installed. Vector search will not be available. "
                "Install with: pip install qdrant-client sentence-transformers"
            )
            self.vector_client = None
            self.embedding_model = None
        except Exception as e:
            logger.error(f"Failed to initialize embedding model: {str(e)}")
            self.vector_client = None
            self.embedding_model = None

    async def connect(self):
        """
        Establish connections to the database.

        Creates a connection pool for efficient database operations.
        """
        try:
            self.db_pool = await asyncpg.create_pool(**self.db_config)
            logger.info("Connected to PostgreSQL database")
        except Exception as e:
            logger.error(f"Failed to connect to PostgreSQL: {str(e)}")
            raise

    async def disconnect(self):
        """Close database connections."""
        if self.db_pool:
            await self.db_pool.close()
            logger.info("Disconnected from PostgreSQL database")

    async def cleanup(self):
        """Clean up resources, including database connections and agents."""
        logger.info("Cleaning up ScriptureSearchAgent resources...")

        # Clean up database connection
        if self.db_pool:
            await self.db_pool.close()
            logger.info("Database pool closed")

        # Clean up user profile agent if it exists
        if self.user_profile_agent:
            try:
                await self.user_profile_agent.cleanup()
                logger.info("UserProfileAgent cleaned up")
            except Exception as e:
                logger.error(f"Error cleaning up UserProfileAgent: {e}")

        # Clean up any other resources
        logger.info("ScriptureSearchAgent cleanup complete")

    async def __aenter__(self):
        """Support for async context manager."""
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Cleanup resources when exiting async context manager."""
        await self.cleanup()

    async def validate_request(self, request: ScriptureSearchRequest) -> bool:
        """
        Validate the search request.

        Args:
            request: The search request to validate

        Returns:
            True if valid, False otherwise
        """
        # The request must contain a query string
        if (
            not request.query
            or not isinstance(request.query, str)
            or not request.query.strip()
        ):
            logger.error("Invalid request: missing or empty query")
            return False

        return True

    def _parse_bible_reference(self, query: str) -> Dict[str, Any]:
        """
        Parse a Bible reference string (e.g. "James 1:5-8", "Psalm 23", "John 3:16")
        into structured components including verse ranges.

        Args:
            query: The query string potentially containing a Bible reference

        Returns:
            Dictionary with book, chapter, verse_start, verse_end (if range)
        """
        # Normalize the query - lowercase and strip whitespace
        query = query.lower().strip()

        # Common book names for reference
        common_books = [
            "genesis",
            "exodus",
            "leviticus",
            "numbers",
            "deuteronomy",
            "joshua",
            "judges",
            "ruth",
            "1 samuel",
            "2 samuel",
            "1 kings",
            "2 kings",
            "1 chronicles",
            "2 chronicles",
            "ezra",
            "nehemiah",
            "esther",
            "job",
            "psalm",
            "psalms",
            "proverbs",
            "ecclesiastes",
            "song of solomon",
            "song of songs",
            "isaiah",
            "jeremiah",
            "lamentations",
            "ezekiel",
            "daniel",
            "hosea",
            "joel",
            "amos",
            "obadiah",
            "jonah",
            "micah",
            "nahum",
            "habakkuk",
            "zephaniah",
            "haggai",
            "zechariah",
            "malachi",
            "matthew",
            "mark",
            "luke",
            "john",
            "acts",
            "romans",
            "1 corinthians",
            "2 corinthians",
            "galatians",
            "ephesians",
            "philippians",
            "colossians",
            "1 thessalonians",
            "2 thessalonians",
            "1 timothy",
            "2 timothy",
            "titus",
            "philemon",
            "hebrews",
            "james",
            "1 peter",
            "2 peter",
            "1 john",
            "2 john",
            "3 john",
            "jude",
            "revelation",
        ]

        # Add shorter forms of book names
        additional_books = {
            "gen": "genesis",
            "exod": "exodus",
            "lev": "leviticus",
            "num": "numbers",
            "deut": "deuteronomy",
            "josh": "joshua",
            "judg": "judges",
            "1 sam": "1 samuel",
            "2 sam": "2 samuel",
            "1 kgs": "1 kings",
            "2 kgs": "2 kings",
            "1 chr": "1 chronicles",
            "2 chr": "2 chronicles",
            "neh": "nehemiah",
            "ps": "psalm",
            "prov": "proverbs",
            "eccl": "ecclesiastes",
            "song": "song of solomon",
            "isa": "isaiah",
            "jer": "jeremiah",
            "lam": "lamentations",
            "ezek": "ezekiel",
            "dan": "daniel",
            "hos": "hosea",
            "mic": "micah",
            "nah": "nahum",
            "hab": "habakkuk",
            "zeph": "zephaniah",
            "hag": "haggai",
            "zech": "zechariah",
            "mal": "malachi",
            "matt": "matthew",
            "mk": "mark",
            "lk": "luke",
            "jn": "john",
            "rom": "romans",
            "1 cor": "1 corinthians",
            "2 cor": "2 corinthians",
            "gal": "galatians",
            "eph": "ephesians",
            "phil": "philippians",
            "col": "colossians",
            "1 thess": "1 thessalonians",
            "2 thess": "2 thessalonians",
            "1 tim": "1 timothy",
            "2 tim": "2 timothy",
            "phlm": "philemon",
            "heb": "hebrews",
            "jas": "james",
            "1 pet": "1 peter",
            "2 pet": "2 peter",
            "1 jn": "1 john",
            "2 jn": "2 john",
            "3 jn": "3 john",
            "rev": "revelation",
        }

        # Add the additional book names to our list
        all_books = common_books + list(additional_books.keys())

        # Create empty result
        result = {
            "book": None,
            "chapter": None,
            "verse_start": None,
            "verse_end": None,
            "is_range": False,
        }

        # Try to identify the book
        found_book = None
        for book in sorted(
            all_books, key=len, reverse=True
        ):  # Check longer names first
            if book in query:
                found_book = book
                # If we found a short form, replace with the full name
                if book in additional_books:
                    found_book = additional_books[book]
                result["book"] = found_book
                break

        if not result["book"]:
            return result  # No book found

        # Look for chapter and verse pattern
        # Pattern: chapter:verse or chapter:verse-verse
        import re

        chapter_verse_pattern = re.search(r"(\d+):(\d+)(?:-(\d+))?", query)
        if chapter_verse_pattern:
            result["chapter"] = int(chapter_verse_pattern.group(1))
            result["verse_start"] = int(chapter_verse_pattern.group(2))
            if chapter_verse_pattern.group(3):  # We have a verse range
                result["verse_end"] = int(chapter_verse_pattern.group(3))
                result["is_range"] = True
        else:
            # Try to just find a chapter number
            chapter_pattern = re.search(r"\b(\d+)\b", query)
            if chapter_pattern:
                result["chapter"] = int(chapter_pattern.group(1))

        # Log what we found
        logger.debug(f"Parsed reference: {result}")
        return result

    async def preprocess(
        self, request: ScriptureSearchRequest
    ) -> ScriptureSearchRequest:
        """
        Preprocess the search request by interpreting the query string.

        This method extracts structured search parameters from the natural language query.

        Args:
            request: The original search request

        Returns:
            The request with search_params populated
        """
        # Start with default search parameters
        search_params = SearchParameters()

        # Parse the query using our advanced Bible reference parser
        query = request.query.strip()

        # See if this is a Bible reference
        reference_info = self._parse_bible_reference(query)
        if reference_info["book"]:
            search_params.book = reference_info["book"]
            search_params.chapter = reference_info["chapter"]
            search_params.verse = reference_info["verse_start"]

            # If this is a verse range, we'll handle it specially during search
            if reference_info["is_range"]:
                # Store the verse range in user_preferences for later use
                request.user_preferences["verse_range"] = {
                    "start": reference_info["verse_start"],
                    "end": reference_info["verse_end"],
                }
                logger.info(
                    f"Detected verse range: {reference_info['verse_start']}-{reference_info['verse_end']}"
                )
        else:
            # Simple preprocessing logic for non-reference queries
            query = query.lower().strip()

            # Check for book references in common text
            common_books = [
                "genesis",
                "exodus",
                "leviticus",
                "numbers",
                "deuteronomy",
                "joshua",
                "judges",
                "ruth",
                "samuel",
                "kings",
                "chronicles",
                "ezra",
                "nehemiah",
                "esther",
                "job",
                "psalm",
                "psalms",
                "proverbs",
                "ecclesiastes",
                "song",
                "isaiah",
                "jeremiah",
                "lamentations",
                "ezekiel",
                "daniel",
                "hosea",
                "joel",
                "amos",
                "obadiah",
                "jonah",
                "micah",
                "nahum",
                "habakkuk",
                "zephaniah",
                "haggai",
                "zechariah",
                "malachi",
                "matthew",
                "mark",
                "luke",
                "john",
                "acts",
                "romans",
                "corinthians",
                "galatians",
                "ephesians",
                "philippians",
                "colossians",
                "thessalonians",
                "timothy",
                "titus",
                "philemon",
                "hebrews",
                "james",
                "peter",
                "jude",
                "revelation",
            ]

            # Extract potential book names
            for book in common_books:
                if book in query:
                    search_params.book = book
                    break

            # Extract potential chapter and verse numbers
            import re

            chapter_verse = re.search(r"(\d+)(?::(\d+))?", query)
            if chapter_verse:
                search_params.chapter = int(chapter_verse.group(1))
                if chapter_verse.group(2):
                    search_params.verse = int(chapter_verse.group(2))

            # Set keywords (removing book/chapter references for better results)
            if search_params.book:
                # Remove book name and chapter/verse references from keywords
                pattern = rf"{search_params.book}\s+\d+(?::\d+)?"
                keywords = re.sub(pattern, "", query).strip()
                search_params.keywords = keywords if keywords else None
            else:
                search_params.keywords = query

        # Set semantic query the same as the original for hybrid search
        search_params.semantic_query = request.query

        # Update the request with the parsed parameters
        request.search_params = search_params

        return request

    async def _execute_text_search(
        self, params: SearchParameters
    ) -> List[Dict[str, Any]]:
        """
        Execute a PostgreSQL full-text search query on Bible verse tables.

        Args:
            params: The search parameters

        Returns:
            List of matching verses
        """
        if not self.db_pool:
            await self.connect()

        # Determine which translation to search
        translations_to_search = []

        if params.translation:
            # Search only the specified translation
            translations_to_search = [params.translation.upper()]
        else:
            # Default translations if none specified
            default_translations = self.config.get(
                "default_translations", ["KJV", "ASV", "BSB"]
            )
            translations_to_search = default_translations

        try:
            all_results = []

            # For each translation, execute the search query separately
            async with self.db_pool.acquire() as conn:
                for translation in translations_to_search:
                    verses_table = f'"{translation}_verses"'
                    books_table = f'"{translation}_books"'

                    # Check if the tables exist for this translation
                    verses_exists = await conn.fetchval(
                        "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)",
                        f"{translation}_verses",
                    )

                    books_exists = await conn.fetchval(
                        "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)",
                        f"{translation}_books",
                    )

                    if not verses_exists or not books_exists:
                        logger.warning(
                            f"Tables for {translation} don't exist, skipping"
                        )
                        continue

                    # For each translation, build a fresh query with its own parameters
                    conditions = []
                    query_args = []

                    # Add keyword search condition
                    if params.keywords:
                        # Format for tsquery by processing the keywords into a safer format
                        keywords = params.keywords.split()
                        # Remove any special characters that might cause issues with tsquery
                        keywords = [re.sub(r"[^\w]", "", k) for k in keywords if k]
                        # Filter out any empty strings
                        keywords = [k for k in keywords if k]

                        if keywords:
                            keyword_query = " & ".join(keywords)
                            # Use parameter index based on the current query_args length
                            param_index = len(query_args) + 1
                            conditions.append(
                                f"v.tsvector @@ to_tsquery('simple', ${param_index})"
                            )
                            query_args.append(keyword_query)

                    # Add book filter
                    if params.book:
                        conditions.append(f"b.name ILIKE ${len(query_args) + 1}")
                        query_args.append(f"%{params.book}%")

                    # Add chapter filter
                    if params.chapter is not None:
                        conditions.append(f"v.chapter = ${len(query_args) + 1}")
                        query_args.append(params.chapter)

                    # Add verse filter
                    if params.verse is not None:
                        conditions.append(f"v.verse = ${len(query_args) + 1}")
                        query_args.append(params.verse)

                    # If no conditions, skip this translation
                    if not conditions:
                        conditions = ["1=1"]  # Always true condition

                    # Build the complete query
                    where_clause = " AND ".join(conditions)

                    # Handle the rank calculation
                    rank_calc = "0.0"  # Default rank if no keywords
                    if params.keywords and keywords:
                        # Find the position of the keyword parameter in the parameter list
                        keyword_param_index = 0
                        for i, arg in enumerate(query_args):
                            if arg == keyword_query:
                                keyword_param_index = i + 1
                                break

                        # Use the correct parameter index for ranking
                        rank_calc = f"ts_rank(v.tsvector, to_tsquery('simple', ${keyword_param_index}))"

                    query = f"""
                        SELECT 
                            '{translation}_' || v.book_id || '.' || v.chapter || '.' || v.verse AS id,
                            b.name || ' ' || v.chapter || ':' || v.verse AS reference,
                            v.text,
                            b.name AS book,
                            v.chapter,
                            v.verse,
                            '{translation}' AS translation,
                            {rank_calc} AS rank
                        FROM 
                            {verses_table} v
                        JOIN 
                            {books_table} b ON v.book_id = b.book_number
                        WHERE 
                            {where_clause}
                        ORDER BY 
                            rank DESC
                        LIMIT {params.limit}
                    """

                    try:
                        # Execute the query with the proper arguments
                        logger.debug(f"Executing query: {query}")
                        logger.debug(f"Query args: {query_args}")
                        translation_results = await conn.fetch(query, *query_args)
                        all_results.extend([dict(r) for r in translation_results])
                    except Exception as e:
                        logger.error(f"Error searching {translation} verses: {str(e)}")
                        logger.error(f"Query was: {query}")
                        logger.error(f"Args were: {query_args}")

            # Sort combined results by rank
            all_results.sort(key=lambda x: x.get("rank", 0), reverse=True)

            # Apply pagination
            start_idx = params.offset
            end_idx = start_idx + params.limit

            return all_results[start_idx:end_idx]

        except Exception as e:
            logger.error(f"Error executing text search: {str(e)}")
            return []

    async def _execute_vector_search(
        self, params: SearchParameters
    ) -> List[Dict[str, Any]]:
        """
        Execute a vector-based semantic search query.

        Args:
            params: The search parameters

        Returns:
            List of matching verses with similarity scores
        """
        # Check if vector search is available
        if self.vector_client is None or self.embedding_model is None:
            logger.warning(
                "Vector search requested but not available - falling back to text search"
            )
            return []

        try:
            # Get the semantic query from parameters
            query = params.semantic_query
            if not query:
                return []

            # Create query embedding using the embedding model
            query_vector = self.embedding_model.encode(query).tolist()

            # Build search filter - need to format it correctly for Qdrant
            search_filter = None
            filter_conditions = []

            if params.book:
                filter_conditions.append(
                    {"key": "book_name", "match": {"text": params.book}}
                )
            if params.chapter is not None:
                filter_conditions.append(
                    {"key": "chapter", "match": {"value": params.chapter}}
                )
            if params.verse is not None:
                filter_conditions.append(
                    {"key": "verse", "match": {"value": params.verse}}
                )
            if params.translation:
                filter_conditions.append(
                    {
                        "key": "translation",
                        "match": {"text": params.translation.upper()},
                    }
                )

            if filter_conditions:
                search_filter = {"must": filter_conditions}

            # Execute vector search
            try:
                search_results = self.vector_client.search(
                    collection_name=self.vector_collection,
                    query_vector=query_vector,
                    limit=params.limit,
                    offset=params.offset,
                    with_payload=True,
                    query_filter=search_filter,
                )
            except ConnectionError as e:
                logger.warning(
                    f"Could not connect to vector database: {str(e)} - falling back to text search"
                )
                self.vector_search_available = (
                    False  # Disable vector search after connection failure
                )
                return []
            except Exception as e:
                logger.warning(
                    f"Vector search failed with error: {str(e)} - falling back to text search"
                )
                return []

            # Process and format results
            results = []
            for result in search_results:
                verse_data = result.payload
                results.append(
                    {
                        "id": verse_data.get(
                            "string_id", verse_data.get("id")
                        ),  # Use string_id if available
                        "reference": verse_data.get("reference"),
                        "text": verse_data.get("text"),
                        "book": verse_data.get("book_name", verse_data.get("book")),
                        "chapter": verse_data.get("chapter"),
                        "verse": verse_data.get("verse"),
                        "translation": verse_data.get("translation"),
                        "similarity": result.score,
                    }
                )

            return results

        except Exception as e:
            logger.error(f"Vector search failed: {str(e)}")
            return []

    async def _fetch_verse_range(
        self,
        book: str,
        chapter: int,
        start_verse: int,
        end_verse: int,
        translation: str = "KJV",
    ) -> List[Dict[str, Any]]:
        """
        Fetch a range of verses from the database.

        Args:
            book: The name of the book
            chapter: The chapter number
            start_verse: The starting verse number
            end_verse: The ending verse number
            translation: The Bible translation to use

        Returns:
            A list of verse dictionaries
        """
        if not self.db_pool:
            await self.connect()

        try:
            # Connect to the database
            async with self.db_pool.acquire() as conn:
                # Ensure tables exist for this translation
                verses_table = f'"{translation}_verses"'
                books_table = f'"{translation}_books"'

                verses_exists = await conn.fetchval(
                    "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)",
                    f"{translation}_verses",
                )

                books_exists = await conn.fetchval(
                    "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)",
                    f"{translation}_books",
                )

                if not verses_exists or not books_exists:
                    logger.warning(f"Tables for {translation} don't exist, skipping")
                    return []

                # Query to get book_id from name
                book_query = f"""
                    SELECT book_number 
                    FROM {books_table} 
                    WHERE name ILIKE $1
                """
                book_id = await conn.fetchval(book_query, f"%{book}%")

                if book_id is None:
                    logger.warning(f"Book '{book}' not found in {translation}")
                    return []

                # Query for the verse range
                verse_query = f"""
                    SELECT 
                        '{translation}_' || v.book_id || '.' || v.chapter || '.' || v.verse AS id,
                        b.name || ' ' || v.chapter || ':' || v.verse AS reference,
                        v.text,
                        b.name AS book,
                        v.chapter,
                        v.verse,
                        '{translation}' AS translation,
                        1.0 AS rank
                    FROM 
                        {verses_table} v
                    JOIN 
                        {books_table} b ON v.book_id = b.book_number
                    WHERE 
                        v.book_id = $1 
                        AND v.chapter = $2
                        AND v.verse >= $3
                        AND v.verse <= $4
                    ORDER BY 
                        v.verse ASC
                """

                verses = await conn.fetch(
                    verse_query, book_id, chapter, start_verse, end_verse
                )
                return [dict(v) for v in verses]

        except Exception as e:
            logger.error(f"Error fetching verse range: {str(e)}")
            return []

    async def get_verses_by_reference(
        self, reference: str, translation: str = "KJV"
    ) -> List[Dict[str, Any]]:
        """
        Public method to retrieve Bible verses by reference.
        This method can be called by other agents to get verses without creating a full search request.

        Args:
            reference: Bible reference string (e.g. "John 3:16", "Psalm 23:1-6")
            translation: Bible translation to use (defaults to KJV)

        Returns:
            List of verse dictionaries with text, reference, etc.
        """
        # Check cache first
        cache_key = f"{translation}:{reference}"
        cached_verses = self.reference_cache.get(cache_key)
        if cached_verses:
            logger.info(f"Cache hit for verse reference: {reference} [{translation}]")
            return cached_verses

        # Parse the reference
        parsed = self._parse_bible_reference(reference)

        # If we couldn't parse a book, return empty list
        if not parsed["book"]:
            logger.warning(f"Could not parse book from reference: {reference}")
            return []

        # If we have a verse range, use _fetch_verse_range
        if parsed["is_range"] and parsed["verse_end"]:
            verses = await self._fetch_verse_range(
                book=parsed["book"],
                chapter=parsed["chapter"],
                start_verse=parsed["verse_start"],
                end_verse=parsed["verse_end"],
                translation=translation,
            )
            # Cache the results
            if verses:
                self.reference_cache.set(cache_key, verses)
            return verses

        # If we have just a single verse
        elif parsed["verse_start"]:
            verses = await self._fetch_verse_range(
                book=parsed["book"],
                chapter=parsed["chapter"],
                start_verse=parsed["verse_start"],
                end_verse=parsed["verse_start"],  # Same as start for single verse
                translation=translation,
            )
            # Cache the results
            if verses:
                self.reference_cache.set(cache_key, verses)
            return verses

        # If we have just a chapter
        elif parsed["chapter"]:
            # For a whole chapter, we need to find the max verse
            if not self.db_pool:
                await self.connect()

            try:
                async with self.db_pool.acquire() as conn:
                    verses_table = f'"{translation}_verses"'
                    books_table = f'"{translation}_books"'

                    # Get book_id from name
                    book_query = f"""
                        SELECT book_number 
                        FROM {books_table} 
                        WHERE name ILIKE $1
                    """
                    book_id = await conn.fetchval(book_query, f"%{parsed['book']}%")

                    if book_id is None:
                        logger.warning(
                            f"Book '{parsed['book']}' not found in {translation}"
                        )
                        return []

                    # Find max verse in this chapter
                    max_verse_query = f"""
                        SELECT MAX(verse) 
                        FROM {verses_table} 
                        WHERE book_id = $1 AND chapter = $2
                    """
                    max_verse = await conn.fetchval(
                        max_verse_query, book_id, parsed["chapter"]
                    )

                    if not max_verse:
                        logger.warning(
                            f"Could not find verses in chapter {parsed['chapter']} of {parsed['book']}"
                        )
                        return []

                    # Now fetch the whole chapter
                    verses = await self._fetch_verse_range(
                        book=parsed["book"],
                        chapter=parsed["chapter"],
                        start_verse=1,
                        end_verse=max_verse,
                        translation=translation,
                    )

                    # Cache the results
                    if verses:
                        self.reference_cache.set(cache_key, verses)
                    return verses

            except Exception as e:
                logger.error(f"Error retrieving chapter: {str(e)}")
                return []
        else:
            logger.warning(f"Reference {reference} is missing chapter information")
            return []

    async def get_verse_text(self, reference: str, translation: str = "KJV") -> str:
        """
        Get just the text of a Bible verse by reference.

        Args:
            reference: Bible reference string (e.g. "John 3:16")
            translation: Bible translation to use (defaults to KJV)

        Returns:
            The verse text or empty string if not found
        """
        verses = await self.get_verses_by_reference(reference, translation)
        if verses:
            # If multiple verses, join them with spaces
            return " ".join(verse["text"] for verse in verses)
        return ""

    async def process(self, request: ScriptureSearchRequest) -> ScriptureSearchResponse:
        """
        Process the search request and return matching verses.

        Args:
            request: The preprocessed search request

        Returns:
            The search response with matching verses
        """
        # Apply rate limiting for intensive searches if configured (unless disabled)
        disable_rate_limiting = self.config.get("disable_rate_limiting", False)
        user_id = request.user_id or "anonymous"

        if (
            not disable_rate_limiting
            and self.search_rate_limiter
            and not self.search_rate_limiter.check_rate_limit(user_id)
        ):
            logger.warning(f"Rate limit exceeded for user {user_id}")
            return ScriptureSearchResponse(
                success=False,
                error="Search rate limit exceeded. Please try again shortly.",
                original_query=request.query,
                search_parameters={},
                verses=[],
                total_results=0,
                page=1,
                total_pages=1,
                search_type="none",
            )

        # Use the search parameters from preprocessing
        params = request.search_params

        # Get user profile data for personalization if user_id is provided
        user_profile_data = None
        if (
            request.user_id
            and request.user_id != "anonymous"
            and self.user_profile_agent
        ):
            user_profile_data = await self._fetch_user_profile_data(request.user_id)

            # Apply personalization based on user preferences
            if user_profile_data and user_profile_data.get("preferences"):
                preferences = user_profile_data["preferences"]

                # Use preferred translation if user has one and hasn't explicitly specified one
                if not params.translation and preferences.get("preferred_translation"):
                    params.translation = preferences["preferred_translation"]
                    logger.info(
                        f"Using user's preferred translation: {params.translation}"
                    )

                # If this is a general search, consider boosting results from favorite books
                if (
                    preferences.get("favorite_books")
                    and not params.book
                    and params.keywords
                ):
                    logger.info("User has favorite books, will boost relevant results")
                    request.user_preferences["favorite_books"] = preferences.get(
                        "favorite_books"
                    )

        # Check cache for the entire request if enabled
        # Use JSON string representation for hashing instead of direct frozenset
        # This handles nested dictionaries and lists properly
        import json
        import hashlib

        # Convert to a stable JSON string and hash it
        request_dict = request.dict()
        json_str = json.dumps(request_dict, sort_keys=True)
        hash_val = hashlib.md5(json_str.encode()).hexdigest()
        cache_key = f"search:{hash_val}"

        cached_response = self.cache.get(cache_key) if hasattr(self, "cache") else None

        if cached_response:
            logger.info(f"Cache hit for search request: {request.query}")
            return ScriptureSearchResponse(**cached_response)

        # Check if the user has specified a translation in their preferences
        if "translation" in request.user_preferences:
            params.translation = request.user_preferences["translation"]
            logger.info(f"Using preferred translation: {params.translation}")

        # Special handling for verse ranges
        if "verse_range" in request.user_preferences:
            # This is a verse range query
            verse_range = request.user_preferences["verse_range"]

            # If we have all the necessary components for a verse range
            if (
                params.book
                and params.chapter
                and verse_range["start"]
                and verse_range["end"]
            ):
                # Get the translation (use default if not specified)
                translation = params.translation or "KJV"

                # Fetch the verse range directly
                verses = await self._fetch_verse_range(
                    book=params.book,
                    chapter=params.chapter,
                    start_verse=verse_range["start"],
                    end_verse=verse_range["end"],
                    translation=translation,
                )

                # Create the response with the verse range
                response = ScriptureSearchResponse(
                    success=True,
                    original_query=request.query,
                    search_parameters=params.dict(),
                    verses=[ScriptureVerse(**verse) for verse in verses],
                    total_results=len(verses),
                    page=1,
                    total_pages=1,
                    search_type="direct_reference",
                )

                # Cache the response
                if hasattr(self, "cache"):
                    self.cache.set(cache_key, response.dict())

                return response

        # If user has preferred search type, try to honor that
        if "search_type" in request.user_preferences:
            preferred_type = request.user_preferences["search_type"]
            if preferred_type == "vector" and self.vector_search_available:
                logger.info("User prefers vector search")
            elif preferred_type == "text":
                logger.info("User prefers text search")

        # Determine the search type based on parameters
        search_type = "text"

        # Only use vector search if it's available
        if (
            self.vector_search_available
            and params.semantic_query
            and self.vector_client
        ):
            if not (params.keywords or params.book or params.chapter or params.verse):
                search_type = "vector"
            elif params.keywords or params.book or params.chapter or params.verse:
                search_type = "hybrid"
        else:
            # Fall back to text search if vector search is not available
            logger.info("Using text search only (vector search not available)")
            search_type = "text"

        # Execute the appropriate search
        verses = []
        if search_type in ["text", "hybrid"]:
            text_results = await self._execute_text_search(params)
            verses.extend(text_results)

        if search_type in ["vector", "hybrid"]:
            vector_results = await self._execute_vector_search(params)
            # If doing a hybrid search, we need to merge and deduplicate results
            if search_type == "hybrid":
                # Simple deduplication by verse ID
                verse_ids = {v["id"] for v in verses}
                for result in vector_results:
                    if result["id"] not in verse_ids:
                        verses.append(result)

                # Re-sort by combined ranking
                verses.sort(
                    key=lambda v: (v.get("rank", 0) + v.get("similarity", 0)),
                    reverse=True,
                )
            else:
                verses = vector_results

        # Truncate to requested limit
        verses = verses[: params.limit]

        # Create the response
        response = ScriptureSearchResponse(
            success=True,
            original_query=request.query,
            search_parameters=params.dict(),
            verses=[ScriptureVerse(**verse) for verse in verses],
            total_results=len(
                verses
            ),  # This would be the total count in a real implementation
            page=(params.offset // params.limit) + 1,
            total_pages=1,  # This would be calculated in a real implementation
            search_type=search_type,
        )

        # Cache the response if we got results
        if verses and hasattr(self, "cache"):
            self.cache.set(cache_key, response.dict())

        # Record the search and viewing of scripture in the user profile
        if (
            request.user_id
            and request.user_id != "anonymous"
            and self.user_profile_agent
            and verses
        ):
            # Record only the top result to avoid overwhelming the history
            top_verse = verses[0]
            await self._record_scripture_reading(
                user_id=request.user_id,
                verse_reference=top_verse["reference"],
                translation=top_verse["translation"],
            )

        return response

    async def postprocess(
        self, response: ScriptureSearchResponse
    ) -> ScriptureSearchResponse:
        """
        Postprocess the search response.

        This method could enrich the response with additional information,
        format results based on user preferences, etc.

        Args:
            response: The raw search response

        Returns:
            The enhanced search response
        """
        # In a real implementation, this method could:
        # - Add related verses or cross-references
        # - Format results based on user preferences
        # - Add explanatory content for search results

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
        # Convert AgentRequest to ScriptureSearchRequest
        metadata = request.metadata or {}

        search_request = ScriptureSearchRequest(
            request_id=request.request_id,
            user_id=request.user_id,
            query=request.query,
            metadata=request.metadata,
            query_type=metadata.get("query_type", "text"),
            translation=metadata.get("scripture_version", "ESV"),
            limit=metadata.get("limit", 10),
            user_preferences=metadata.get("personalization", {}),
        )

        # Execute the search using the inherited execute method from BaseAgent
        return await self.execute(search_request)

    async def _fetch_user_profile_data(self, user_id: str) -> Optional[Dict[str, Any]]:
        """
        Fetch user profile data for search personalization.

        Args:
            user_id: The ID of the user to fetch profile data for

        Returns:
            Dictionary containing user preferences and reading history, or None if unavailable
        """
        if not self.user_profile_agent or not USER_PROFILE_AGENT_AVAILABLE:
            self.logger.warning("UserProfileAgent not available for personalization")
            return None

        try:
            # Create request to get user profile
            profile_request = UserProfileRequest(
                operation=ProfileOperationType.GET_PROFILE, user_id=user_id
            )

            # Execute the request
            profile_response = await self.user_profile_agent.execute(profile_request)

            if not profile_response.success:
                self.logger.warning(
                    f"Failed to get user profile: {profile_response.error}"
                )
                return None

            # Return combined profile data
            return {
                "preferences": (
                    profile_response.preferences.model_dump()
                    if profile_response.preferences
                    else {}
                ),
                "reading_history": (
                    profile_response.reading_history.model_dump()
                    if profile_response.reading_history
                    else {}
                ),
                "stats": profile_response.stats if profile_response.stats else {},
            }
        except Exception as e:
            self.logger.error(f"Error fetching user profile data: {e}")
            return None

    async def _record_scripture_reading(
        self, user_id: str, verse_reference: str, translation: str = "KJV"
    ) -> bool:
        """
        Record a scripture reading in the user's profile.

        Args:
            user_id: The ID of the user
            verse_reference: The reference that was read (e.g., "John 3:16")
            translation: The translation that was used

        Returns:
            True if recording was successful, False otherwise
        """
        if not self.user_profile_agent or not USER_PROFILE_AGENT_AVAILABLE:
            self.logger.warning("UserProfileAgent not available for recording reading")
            return False

        try:
            # Create reading entry
            now = datetime.now().isoformat()
            reading_entry = ReadingEntry(
                timestamp=now,
                reference=verse_reference,
                duration_seconds=None,  # We don't track duration for search
                completed=True,
            )

            # Create request to record reading
            reading_request = UserProfileRequest(
                operation=ProfileOperationType.RECORD_READING,
                user_id=user_id,
                reading_entry=reading_entry,
            )

            # Execute the request
            reading_response = await self.user_profile_agent.execute(reading_request)

            if not reading_response.success:
                self.logger.warning(
                    f"Failed to record reading: {reading_response.error}"
                )
                return False

            self.logger.info(
                f"Recorded scripture reading for user {user_id}: {verse_reference}"
            )
            return True
        except Exception as e:
            self.logger.error(f"Error recording scripture reading: {e}")
            return False
