"""
WebSearchAgent - Agent that provides web search functionality using DuckDuckGo.

This agent integrates with DuckDuckGo search to provide web search capability,
allowing the chatbot to retrieve up-to-date information from the web without requiring API keys.
"""

# Standard library imports
import os
import json
import logging
import asyncio
import time
from typing import Dict, List, Any, Optional

# Import BaseAgent and related types
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Import utility modules
from pydantic import BaseModel, Field

# Configure logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("agent.web_search")

# Try to import the DuckDuckGo search library
try:
    from duckduckgo_search import DDGS

    DUCKDUCKGO_SEARCH_AVAILABLE = True
except ImportError:
    logger.warning(
        "duckduckgo-search package not available. Web search functionality will be limited."
    )
    logger.warning("Install it using: pip install duckduckgo-search")
    DUCKDUCKGO_SEARCH_AVAILABLE = False

# Load environment variables
from utils.env_loader import load_environment_variables

load_environment_variables()


class SearchResult(BaseModel):
    """Model for a single search result"""

    title: str = Field(..., description="Title of the search result")
    url: str = Field(..., description="URL of the search result")
    snippet: str = Field(..., description="Snippet or description of the search result")
    position: int = Field(..., description="Position in search results")


class WebSearchRequest(AgentRequest):
    """Request model for the WebSearchAgent"""

    query: str = Field(..., description="The search query")
    num_results: int = Field(5, description="Number of results to return")
    search_type: str = Field(
        "web", description="Type of search to perform (web, news, image)"
    )
    safe_search: bool = Field(
        True, description="Whether to enable safe search filtering"
    )
    additional_params: Optional[Dict[str, Any]] = Field(
        None, description="Additional search parameters"
    )


class WebSearchResponse(AgentResponse):
    """Response model for the WebSearchAgent"""

    results: List[SearchResult] = Field(
        default_factory=list, description="The search results"
    )
    total_results: int = Field(0, description="Total number of results available")
    query: str = Field("", description="The query that was searched")
    search_time_ms: float = Field(
        0, description="Time taken to perform the search in milliseconds"
    )


class WebSearchAgent(BaseAgent):
    """
    Agent for performing web searches using DuckDuckGo.

    This agent uses the duckduckgo-search package to provide web search capability
    without requiring API keys.
    """

    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the WebSearchAgent.

        Args:
            config: Configuration options for the agent
        """
        # Set default config if None provided
        if config is None:
            config = {
                "cache_ttl": int(os.environ.get("CACHE_TTL", "3600")),  # 1 hour
                "rate_limit": int(
                    os.environ.get("RATE_LIMIT", "5")
                ),  # 5 searches per minute
                "max_results": int(os.environ.get("MAX_RESULTS", "10")),
                "safe_search": os.environ.get(
                    "SAFE_SEARCH", "moderate"
                ),  # moderate, on, off
                "region": os.environ.get("SEARCH_REGION", "wt-wt"),  # DuckDuckGo region
            }

        # Initialize the base agent
        super().__init__("web_search", config)

        # Check if DuckDuckGo search is available
        if not DUCKDUCKGO_SEARCH_AVAILABLE:
            logger.warning(
                "DuckDuckGo search package not available. Web search will not function."
            )
        else:
            logger.info("DuckDuckGo search provider initialized")

    async def validate_request(self, request: WebSearchRequest) -> bool:
        """
        Validate the web search request.

        Args:
            request: The search request to validate

        Returns:
            True if valid, False otherwise
        """
        if not request.query or not request.query.strip():
            logger.warning("Empty search query")
            return False

        if request.num_results <= 0 or request.num_results > self.config.get(
            "max_results", 10
        ):
            logger.warning(f"Invalid num_results: {request.num_results}")
            request.num_results = min(
                max(1, request.num_results), self.config.get("max_results", 10)
            )

        return True

    async def process(self, request: WebSearchRequest) -> WebSearchResponse:
        """
        Process the web search request using DuckDuckGo.

        Args:
            request: The web search request

        Returns:
            The web search response
        """
        if not await self.validate_request(request):
            return WebSearchResponse(
                success=False, error="Invalid search request", query=request.query
            )

        # Create cache key based on the query and other parameters
        cache_key = (
            f"search:{request.query}:{request.num_results}:{request.search_type}"
        )

        # Check cache first if enabled
        if self.use_caching and self.cache:
            cached_result = self.cache.get(cache_key)
            if cached_result:
                try:
                    logger.info("Found cached search results")
                    results = (
                        json.loads(cached_result)
                        if isinstance(cached_result, str)
                        else cached_result
                    )
                    return WebSearchResponse(
                        success=True,
                        results=[SearchResult(**r) for r in results.get("results", [])],
                        total_results=results.get("total_results", 0),
                        query=request.query,
                        search_time_ms=0,  # Cached, so no search time
                    )
                except Exception as e:
                    logger.warning(f"Error parsing cached search results: {e}")

        # If not cached, perform the search
        try:
            return await self._search_duckduckgo(request)
        except Exception as e:
            logger.error(f"Error performing search: {e}")
            return WebSearchResponse(
                success=False, error=f"Search failed: {str(e)}", query=request.query
            )

    async def _search_duckduckgo(self, request: WebSearchRequest) -> WebSearchResponse:
        """
        Perform search using DuckDuckGo via the duckduckgo-search package.

        Args:
            request: The search request

        Returns:
            The search response
        """
        if not DUCKDUCKGO_SEARCH_AVAILABLE:
            return WebSearchResponse(
                success=False,
                error="duckduckgo-search package is required. Install with 'pip install duckduckgo-search'",
                query=request.query,
            )

        try:
            # Record start time
            start_time = time.time()

            # Set safe search parameter
            safesearch = "moderate"  # default
            if request.safe_search:
                safesearch = "on"
            else:
                safesearch = "off"

            # Define the region from config
            region = self.config.get("region", "wt-wt")

            # Use asyncio to run the synchronous ddg search function in a thread pool
            loop = asyncio.get_event_loop()
            search_results_raw = await loop.run_in_executor(
                None,
                lambda: DDGS().text(
                    request.query,
                    region=region,
                    safesearch=safesearch,
                    max_results=request.num_results,
                ),
            )

            # Convert results to our model
            search_results = []
            for position, result in enumerate(search_results_raw, 1):
                search_results.append(
                    SearchResult(
                        title=result.get("title", ""),
                        url=result.get("href")
                        or result.get(
                            "link", ""
                        ),  # Different backends use different keys
                        snippet=result.get("body") or result.get("snippet", ""),
                        position=position,
                    )
                )

            # Calculate search time
            end_time = time.time()
            search_time_ms = (end_time - start_time) * 1000

            # Create response
            response = WebSearchResponse(
                success=True,
                results=search_results,
                total_results=len(search_results),
                query=request.query,
                search_time_ms=search_time_ms,
            )

            # Cache the results if we found any
            if self.use_caching and self.cache and search_results:
                self.cache.set(
                    f"search:{request.query}:{request.num_results}:{request.search_type}",
                    {
                        "results": [r.dict() for r in search_results],
                        "total_results": len(search_results),
                    },
                    self.config.get("cache_ttl", 3600),  # Cache for 1 hour by default
                )

            return response

        except Exception as e:
            logger.error(f"Error in DuckDuckGo search: {e}")
            return WebSearchResponse(
                success=False,
                error=f"DuckDuckGo search failed: {str(e)}",
                query=request.query,
            )

    async def execute(self, request: WebSearchRequest) -> WebSearchResponse:
        """
        Execute a web search using DuckDuckGo.

        Args:
            request: The web search request

        Returns:
            The web search response
        """
        try:
            # Check if DuckDuckGo search is available
            if not DUCKDUCKGO_SEARCH_AVAILABLE:
                return WebSearchResponse(
                    success=False,
                    error="duckduckgo-search package is required for web search. Please install it using 'pip install duckduckgo-search'",
                    query=request.query,
                )

            # Apply rate limiting if configured
            if (
                self.use_rate_limiting
                and hasattr(self, "rate_limiter")
                and self.rate_limiter
            ):
                user_id = request.user_id or "anonymous"
                if not self.rate_limiter.check_rate_limit(user_id):
                    return WebSearchResponse(
                        success=False,
                        error="Rate limit exceeded. Please try again later.",
                        query=request.query,
                    )

            # Process the search request
            return await self.process(request)

        except Exception as e:
            logger.error(f"Error executing web search: {e}")
            return WebSearchResponse(
                success=False,
                error=f"Search execution failed: {str(e)}",
                query=request.query,
            )
