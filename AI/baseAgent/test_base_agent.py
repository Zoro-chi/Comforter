import asyncio
import sys
import os

# Add parent directory to import path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse


class TestAgent(BaseAgent):
    """A concrete implementation of BaseAgent for testing"""

    async def process(self, request: AgentRequest) -> AgentResponse:
        return AgentResponse(
            message=f"Hello from {self.name}", data=request.model_dump()
        )


async def test_base_agent_execution():
    # Initialize the test agent
    agent = TestAgent(name="TestAgent")

    # Create a test request
    request = AgentRequest(user_id="test_user", query="test query")

    # Execute the request
    response = await agent.execute(request)

    # Verify the response
    assert response.success is True
    assert response.error is None
    assert response.message == "Hello from TestAgent"
    assert "query" in response.data
    assert response.data["query"] == "test query"

    print("TestAgent executed successfully with response:", response)


async def test_base_agent_error_handling():
    # Create an agent that raises an exception
    class ErrorAgent(BaseAgent):
        async def process(self, request: AgentRequest) -> AgentResponse:
            raise ValueError("Test error")

    # Initialize the error agent
    agent = ErrorAgent(name="ErrorAgent")

    # Create a test request
    request = AgentRequest(user_id="test_user")

    # Execute the request
    response = await agent.execute(request)

    # Verify error handling
    assert response.success is False
    assert "Test error" in response.error

    print("ErrorAgent handled error successfully with response:", response)


if __name__ == "__main__":
    # Run the tests
    asyncio.run(test_base_agent_execution())
    asyncio.run(test_base_agent_error_handling())
