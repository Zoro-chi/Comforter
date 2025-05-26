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

            # Apply Christian content filtering
            logger.info(
                f"Pre-filtering: {len(search_results)} results for query '{request.query}'"
            )
            filtered_results = self._filter_search_results(
                search_results, request.query
            )
            logger.info(
                f"Post-filtering: {len(filtered_results)} results for query '{request.query}'"
            )

            # Use filtered results
            search_results = filtered_results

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

    def _filter_search_results(
        self, results: List[SearchResult], query: str
    ) -> List[SearchResult]:
        """
        Filter search results to ensure they align with Christian values and remove
        non-Christian spiritual content like astrology, tarot, etc.

        Args:
            results: The original search results
            query: The original query

        Returns:
            Filtered search results
        """
        # Keywords that indicate content that should be filtered out
        non_christian_keywords = [
            "astrology",
            "horoscope",
            "zodiac",
            "tarot",
            "psychic",
            "fortune telling",
            "palm reading",
            "spiritual energy",
            "crystal healing",
            "reiki",
            "chakra",
            "aura reading",
            "mystical energy",
            "wicca",
            "pagan",
            "divination",
            "witchcraft",
            "spell",
            "occult",
            "new age",
            "astrological",
            "natal chart",
            "mercury retrograde",
            "full moon ritual",
            "spiritual forecast",
            "energy forecast",
            "energy update",
            "astrological energy",
            "soul magic",
            "karmic",
            "energy healing",
            "manifestation",
            "lunar cycle",
            "spirit guide",
            "psychic reading",
            "energy shift",
            "cleansing ritual",
            "soul trek",
            "signs from the universe",
        ]

        # Christian-related keywords to prioritize
        christian_keywords = [
            "bible",
            "jesus",
            "christ",
            "church",
            "christian",
            "prayer",
            "faith",
            "god",
            "gospel",
            "scripture",
            "worship",
            "ministry",
            "salvation",
            "pastor",
            "theology",
            "denomination",
            "religion",
            "christianity",
            "biblical",
            "missionary",
            "sermon",
            "baptism",
            "holy spirit",
            "discipleship",
            "evangelist",
            "biblical study",
        ]

        # Words that are potentially ambiguous and should be evaluated based on context
        ambiguous_words = ["spiritual", "meditation", "peace", "mindfulness"]

        filtered_results = []

        # If the query is explicitly about non-Christian spirituality,
        # we need stricter filtering
        query_lower = query.lower()
        is_explicitly_non_christian = any(
            keyword in query_lower for keyword in non_christian_keywords
        )
        is_explicitly_christian = any(
            keyword in query_lower for keyword in christian_keywords
        )

        # For each result, check if it should be included
        for result in results:
            # Convert text to lowercase for case-insensitive matching
            title_lower = result.title.lower()
            snippet_lower = result.snippet.lower()
            url_lower = result.url.lower()
            combined_text = f"{title_lower} {snippet_lower} {url_lower}"

            # Check if result contains non-Christian spiritual content
            contains_non_christian = any(
                keyword in combined_text for keyword in non_christian_keywords
            )

            # Check for explicitly Christian domains or sources
            christian_domain = any(
                domain in url_lower
                for domain in [
                    "bible.com",
                    "biblegateway.com",
                    "christianity.com",
                    "gotquestions.org",
                    "biblestudytools.com",
                    "blueletterbible.org",
                    "desiringgod.org",
                    "biblehub.com",
                    "christian",
                    "church",
                    "faith",
                    "ministry",
                    "gospel",
                ]
            )

            # Check if result is explicitly Christian content
            is_christian_content = (
                any(keyword in combined_text for keyword in christian_keywords)
                or christian_domain
            )

            # If the content contains both Christian and non-Christian elements,
            # we need to determine which is more dominant
            is_mixed_content = is_christian_content and contains_non_christian

            if is_mixed_content:
                # For mixed content, check if the Christian content appears to be critical of the non-Christian content
                # Words that suggest critical analysis
                critical_words = [
                    "avoid",
                    "beware",
                    "danger",
                    "warning",
                    "false",
                    "wrong",
                    "sin",
                    "should not",
                    "against",
                    "forbidden",
                    "bible says",
                    "scripture says",
                ]
                is_critical_of_non_christian = any(
                    word in combined_text for word in critical_words
                )

                if is_critical_of_non_christian:
                    # Include content that critiques non-Christian practices from a Christian perspective
                    filtered_results.append(result)
                    continue

            # Main filtering logic
            if is_christian_content and not is_mixed_content:
                # Include explicitly Christian content
                filtered_results.append(result)
            elif contains_non_christian:
                # Skip content with non-Christian spiritual elements
                continue
            elif not is_explicitly_non_christian or is_explicitly_christian:
                # For general queries or explicitly Christian queries, include neutral content
                filtered_results.append(result)

        # If we filtered out too many results or have results with non-Christian spiritual content
        if len(filtered_results) < 3 and results:
            logger.info(
                f"Insufficient quality results for '{query}', attempting to find Christian-relevant content"
            )

            # Try multiple Christian-focused search queries for better coverage
            christian_queries = [
                f"{query} christian perspective",
                f"biblical view on {query}",
                f"christian approach to {query}",
                f"what does the bible say about {query}",
            ]

            # Test each query until we get good results
            for christian_query in christian_queries:
                if len(filtered_results) >= 3:
                    break  # We have enough results, stop searching

                try:
                    logger.info(
                        f"Trying enhanced Christian search: '{christian_query}'"
                    )

                    # Perform a direct search
                    safesearch = "on"  # Always use safe search for Christian content
                    region = self.config.get("region", "wt-wt")

                    # Direct synchronous search
                    enhanced_results_raw = DDGS().text(
                        christian_query,
                        region=region,
                        safesearch=safesearch,
                        max_results=10,  # Get more results for better filtering
                    )

                    # Process the enhanced results
                    found_christian_results = False
                    if enhanced_results_raw:
                        # Add any Christian-relevant results
                        for position, result in enumerate(
                            enhanced_results_raw, len(filtered_results) + 1
                        ):
                            # Skip if we already have enough results
                            if len(filtered_results) >= 5:
                                break

                            search_result = SearchResult(
                                title=result.get("title", ""),
                                url=result.get("href") or result.get("link", ""),
                                snippet=result.get("body") or result.get("snippet", ""),
                                position=position,
                            )

                            # Check for explicitly Christian content
                            title_lower = search_result.title.lower()
                            snippet_lower = search_result.snippet.lower()
                            url_lower = search_result.url.lower()
                            combined_text = f"{title_lower} {snippet_lower} {url_lower}"

                            christian_domains = [
                                "bible.com",
                                "biblegateway.com",
                                "christianity",
                                "biblehub",
                                "gotquestions.org",
                                "biblestudytools",
                                "crosswalk",
                                "desiringgod",
                                "gospel",
                                "christian",
                            ]

                            is_christian_domain = any(
                                domain in url_lower for domain in christian_domains
                            )
                            has_christian_keywords = any(
                                keyword in combined_text
                                for keyword in [
                                    "bible",
                                    "jesus",
                                    "christ",
                                    "scripture",
                                    "christian",
                                    "faith",
                                    "gospel",
                                ]
                            )

                            # Skip non-Christian spiritual content
                            non_christian_keywords = [
                                "astrology",
                                "horoscope",
                                "zodiac",
                                "tarot",
                                "psychic",
                                "energy forecast",
                                "crystal",
                                "chakra",
                            ]
                            has_non_christian = any(
                                keyword in combined_text
                                for keyword in non_christian_keywords
                            )

                            if (
                                is_christian_domain or has_christian_keywords
                            ) and not has_non_christian:
                                filtered_results.append(search_result)
                                found_christian_results = True

                        # If we found Christian results, we can stop searching
                        if found_christian_results and len(filtered_results) >= 3:
                            break

                except Exception as e:
                    logger.warning(f"Error getting enhanced Christian results: {e}")

            # If still no results, use generic Bible verses
            if not filtered_results:
                try:
                    # Try to find some general Bible verses that might be relevant
                    bible_query = f"bible verses for {query}"
                    bible_results_raw = DDGS().text(
                        bible_query,
                        region=self.config.get("region", "wt-wt"),
                        safesearch="on",
                        max_results=3,
                    )

                    if bible_results_raw:
                        for position, result in enumerate(bible_results_raw, 1):
                            search_result = SearchResult(
                                title=result.get("title", ""),
                                url=result.get("href") or result.get("link", ""),
                                snippet=result.get("body") or result.get("snippet", ""),
                                position=position,
                            )
                            filtered_results.append(search_result)
                except Exception:
                    pass

            # If still absolutely no results, add a generic Christian wisdom
            if not filtered_results:
                special_result = SearchResult(
                    title="Biblical Wisdom",
                    url="https://www.bible.com",
                    snippet=(
                        "While I couldn't find specific information on this topic, the Bible offers wisdom for many situations. "
                        "Proverbs 3:5-6 reminds us to 'Trust in the LORD with all your heart and lean not on your own understanding; "
                        "in all your ways submit to him, and he will make your paths straight.'"
                    ),
                    position=1,
                )
                filtered_results.append(special_result)

        return filtered_results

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
