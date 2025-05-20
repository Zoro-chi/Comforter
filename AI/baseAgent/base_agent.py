from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
import logging
from pydantic import BaseModel
import uuid

# Import Redis utilities
from utils.redis import RateLimiter, CacheManager

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)


class AgentRequest(BaseModel):
    """Base model for agent requests"""

    user_id: Optional[str] = None
    request_id: Optional[str] = None

    class Config:
        extra = "allow"  # Allow extra fields specific to each agent


class AgentResponse(BaseModel):
    """Base model for agent responses"""

    success: bool = True
    error: Optional[str] = None

    class Config:
        extra = "allow"  # Allow extra fields specific to each agent


class BaseAgent(ABC):
    """
    Base class for all agents in the system.

    This abstract class defines the interface that all specialized
    agents must implement. It provides common functionality and
    ensures consistent behavior across different agent types.
    """

    def __init__(self, name: str, config: Dict[str, Any] = None):
        """
        Initialize a new agent.

        Args:
            name: The name of the agent
            config: Optional configuration parameters
        """
        self.name = name
        self.config = config or {}
        self.logger = logging.getLogger(f"agent.{name}")
        self.logger.info(f"Initializing agent: {name}")

        # Initialize Redis utilities if enabled in config
        self.use_rate_limiting = self.config.get("use_rate_limiting", True)
        self.use_caching = self.config.get("use_caching", True)

        # Setup rate limiter
        if self.use_rate_limiting:
            self.rate_limiter = RateLimiter(namespace=f"{name.lower()}")

        # Setup cache manager with agent-specific namespace
        if self.use_caching:
            cache_ttl = self.config.get("cache_ttl", 3600)  # Default 1 hour
            self.cache = CacheManager(
                namespace=f"{name.lower()}", default_ttl=cache_ttl
            )

    @abstractmethod
    async def process(self, request: AgentRequest) -> AgentResponse:
        """
        Process a request and return a response.

        This is the main entry point for agent functionality and must be
        implemented by all agent classes.

        Args:
            request: The input data for the agent to process

        Returns:
            The agent's response
        """
        pass

    async def validate_request(self, request: AgentRequest) -> bool:
        """
        Validate the input request before processing.

        Override this method in subclasses to perform agent-specific
        validation of input data.

        Args:
            request: The request to validate

        Returns:
            True if valid, False otherwise
        """
        return True

    async def preprocess(self, request: AgentRequest) -> AgentRequest:
        """
        Preprocess the request before main processing.

        Override this method in subclasses to perform initial data
        transformations or enrichment.

        Args:
            request: The original request

        Returns:
            The preprocessed request
        """
        return request

    async def postprocess(self, response: AgentResponse) -> AgentResponse:
        """
        Postprocess the response before returning it.

        Override this method in subclasses to perform final adjustments
        to the response data.

        Args:
            response: The original response

        Returns:
            The postprocessed response
        """
        return response

    def _generate_cache_key(self, request: AgentRequest) -> str:
        """
        Generate a cache key based on the request.

        Args:
            request: The request to generate a cache key for

        Returns:
            A string representing the cache key
        """
        # Start with base identifiers if available
        components = []
        if request.user_id:
            components.append(f"user:{request.user_id}")

        # Use request type as part of the key
        components.append(f"type:{request.__class__.__name__}")

        # Add request-specific fields (implement in subclasses if needed)
        # Default implementation uses json string of request dict excluding user_id and request_id
        request_dict = request.dict()
        if "user_id" in request_dict:
            del request_dict["user_id"]
        if "request_id" in request_dict:
            del request_dict["request_id"]

        # Use JSON string representation for hashing instead of direct frozenset
        # This handles nested dictionaries and lists properly
        import json
        import hashlib

        # Use our custom encoder for proper handling of Decimal and other types
        try:
            from utils.json_utils import json_dumps

            # Convert to a stable JSON string and hash it
            json_str = json_dumps(request_dict)
        except ImportError:
            # Fallback to standard json
            json_str = json.dumps(request_dict, sort_keys=True, default=str)

        hash_val = hashlib.md5(json_str.encode()).hexdigest()

        components.append(f"content:{hash_val}")

        return ":".join(components)

    def _check_rate_limit(self, request: AgentRequest) -> bool:
        """
        Check if request is within rate limits.

        Args:
            request: The request to check rate limits for

        Returns:
            True if within limits, False if exceeded
        """
        if not self.use_rate_limiting:
            return True

        # Use user_id if available, otherwise use an anonymous identifier
        identifier = request.user_id or "anonymous"
        return self.rate_limiter.check_rate_limit(identifier)

    async def execute(self, request: AgentRequest) -> AgentResponse:
        """
        Execute the complete request processing pipeline.

        This method orchestrates the validation, preprocessing,
        processing, and postprocessing steps.

        Args:
            request: The input data for the agent

        Returns:
            The final response from the agent
        """
        try:
            # Ensure request has an ID for tracking
            if not request.request_id:
                request.request_id = str(uuid.uuid4())

            # Check rate limits if enabled
            if self.use_rate_limiting and not self._check_rate_limit(request):
                return AgentResponse(
                    success=False, error=f"Rate limit exceeded for {self.name} agent"
                )

            # Check cache if enabled
            if self.use_caching:
                cache_key = self._generate_cache_key(request)
                cached_response = self.cache.get(cache_key)
                if cached_response:
                    self.logger.info(f"Cache hit for request {request.request_id}")
                    # Convert cached dictionary back to appropriate response class
                    response_class = self._get_response_class(request)
                    if response_class:
                        return response_class(**cached_response)
                    return AgentResponse(**cached_response)

            # Validate the request
            if not await self.validate_request(request):
                return AgentResponse(
                    success=False, error=f"Invalid request for {self.name} agent"
                )

            # Preprocess the request
            preprocessed_request = await self.preprocess(request)

            # Process the request
            response = await self.process(preprocessed_request)

            # Postprocess the response
            postprocessed_response = await self.postprocess(response)

            # Cache the response if enabled
            if self.use_caching and postprocessed_response.success:
                cache_key = self._generate_cache_key(request)
                self.cache.set(cache_key, postprocessed_response.dict())

            return postprocessed_response

        except Exception as e:
            self.logger.exception(f"Error in {self.name} agent execution")
            return AgentResponse(
                success=False, error=f"Error in {self.name} agent: {str(e)}"
            )

    def _get_response_class(self, request: AgentRequest) -> Optional[type]:
        """
        Get the appropriate response class for a request type.
        Override this in subclasses to provide specific response classes.

        Args:
            request: The request to get a response class for

        Returns:
            The response class or None to use default AgentResponse
        """
        return None
