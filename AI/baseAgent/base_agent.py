from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
import logging
from pydantic import BaseModel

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

            return postprocessed_response

        except Exception as e:
            self.logger.exception(f"Error in {self.name} agent execution")
            return AgentResponse(
                success=False, error=f"Error in {self.name} agent: {str(e)}"
            )
