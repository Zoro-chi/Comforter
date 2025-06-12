"""
ChatbotAgent - A conversational agent that can use other agents as tools.

This agent integrates with multiple other agents to provide a conversational
interface for users, handling natural language requests and routing them to
the appropriate specialized agent.
"""

# Standard library imports
import os
import sys
import json
import logging
import asyncio
import time
import re
from typing import Dict, List, Any, Optional, Union, Callable

# Add parent directory to path so we can import modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import BaseAgent and related types
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Import utility modules
from utils.redis import CacheManager, RateLimiter
from utils.token_monitor import token_monitor
from pydantic import BaseModel, Field

# Configure logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("agent.chatbot")

# Try to import LLM clients
try:
    from openai import OpenAI, AsyncOpenAI

    OPENAI_AVAILABLE = True
except ImportError:
    logger.warning("OpenAI client not available. Some features may be limited.")
    OPENAI_AVAILABLE = False

try:
    from groq import AsyncGroq

    GROQ_AVAILABLE = True
except ImportError:
    logger.warning("Groq client not available. Some features may be limited.")
    GROQ_AVAILABLE = False

# Load environment variables
from utils.env_loader import load_environment_variables

load_environment_variables()


# Token optimization configuration
class TokenOptimizationConfig:
    """Configuration for token optimization"""

    def __init__(self):
        self.MAX_HISTORY_MESSAGES = int(os.environ.get("TOKEN_OPT_MAX_HISTORY", "6"))
        self.MAX_MESSAGE_LENGTH = int(os.environ.get("TOKEN_OPT_MAX_LENGTH", "500"))
        self.SUMMARY_THRESHOLD = int(os.environ.get("TOKEN_OPT_SUMMARY_THRESHOLD", "8"))
        self.ENABLE_OPTIMIZATION = (
            os.environ.get("TOKEN_OPT_ENABLED", "true").lower() == "true"
        )
        self.ENABLE_MONITORING = (
            os.environ.get("TOKEN_OPT_MONITORING", "true").lower() == "true"
        )

        # Advanced settings
        self.TARGET_TOKENS = int(os.environ.get("TOKEN_OPT_TARGET_TOKENS", "800"))
        self.WARNING_TOKENS = int(os.environ.get("TOKEN_OPT_WARNING_TOKENS", "1200"))
        self.MAX_TOKENS = int(os.environ.get("TOKEN_OPT_MAX_TOKENS", "1500"))
        self.COST_PER_1K_TOKENS = float(
            os.environ.get("TOKEN_OPT_COST_PER_1K_TOKENS", "0.0002")
        )
        self.ANNUAL_REQUEST_ESTIMATE = int(
            os.environ.get("TOKEN_OPT_ANNUAL_REQUEST_ESTIMATE", "150000")
        )

        # Log configuration
        if self.ENABLE_OPTIMIZATION:
            logger.info(
                f"Token optimization enabled - Max history: {self.MAX_HISTORY_MESSAGES}, "
                f"Max length: {self.MAX_MESSAGE_LENGTH}, Summary threshold: {self.SUMMARY_THRESHOLD}, "
                f"Target tokens: {self.TARGET_TOKENS}"
            )


# Tool definitions and response models
class Tool(BaseModel):
    """Definition of a tool that the chatbot can use"""

    name: str = Field(..., description="The name of the tool")
    description: str = Field(..., description="Description of what the tool does")
    agent_class: str = Field(
        ..., description="The agent class that implements this tool"
    )
    required_params: List[str] = Field(
        default_factory=list, description="Required parameters for the tool"
    )
    optional_params: List[str] = Field(
        default_factory=list, description="Optional parameters for the tool"
    )


class Message(BaseModel):
    """A single message in a conversation"""

    role: str = Field(
        ..., description="Role of the message sender (user, assistant, system, tool)"
    )
    content: str = Field(..., description="Content of the message")
    tool_calls: Optional[List[Dict[str, Any]]] = Field(
        None, description="Tool calls made in this message"
    )
    tool_call_id: Optional[str] = Field(
        None, description="ID of the tool call this message responds to"
    )
    name: Optional[str] = Field(None, description="Name of the tool or function")


class ChatbotRequest(AgentRequest):
    """Request model for the ChatbotAgent"""

    # The user's message
    message: str = Field(..., description="The user's message")

    # Conversation history
    conversation_history: List[Message] = Field(
        default_factory=list, description="Previous messages in the conversation"
    )

    # User ID for personalization
    user_id: Optional[str] = Field(None, description="User ID for personalization")

    # User preferences
    user_preferences: Optional[Dict[str, Any]] = Field(
        None, description="User preferences for conversation"
    )


class ChatbotResponse(AgentResponse):
    """Response model for the ChatbotAgent"""

    # The agent's response message
    message: str = Field(..., description="The agent's response message")

    # Tool usage information
    tools_used: List[Dict[str, Any]] = Field(
        default_factory=list,
        description="Information about tools used to generate the response",
    )

    # Updated conversation history
    conversation_history: List[Message] = Field(
        default_factory=list,
        description="Updated conversation history including the new message",
    )

    # Additional context (could be references, suggested next actions, etc.)
    context: Optional[Dict[str, Any]] = Field(
        None, description="Additional context for the response"
    )


class ChatbotAgent(BaseAgent):
    """
    A conversational agent that can use other agents as tools.

    This agent integrates with multiple specialized agents to provide a unified
    conversational interface, handling a wide range of user requests by delegating
    to the appropriate specialized agent.
    """

    def __init__(self, config: Dict[str, Any] = None):
        # Set default configuration
        default_config = {
            "model": "meta-llama/llama-4-scout-17b-16e-instruct",  # Default to Groq model
            "temperature": 0.7,
            "max_tokens": 4096,
            "cache_ttl": 3600,  # 1 hour
            "rate_limit": 10,  # 10 requests per minute
            "use_caching": True,
            "use_rate_limiting": True,
            "debug_mode": False,
        }

        # Merge with provided config
        if config:
            default_config.update(config)

        # Initialize the base agent with a name
        super().__init__("chatbot", default_config)

        # Initialize token optimization
        self.token_optimization = TokenOptimizationConfig()

        # Log the model being used for debugging
        logger.info(
            f"ChatbotAgent initializing with model: {config.get('model') if config else default_config['model']}"
        )

        # Set up cache and rate limiter
        redis_url = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
        self.cache = CacheManager(namespace="chatbot_cache")
        self.rate_limiter = RateLimiter(namespace="chatbot_rate_limiter")

        # Set up LLM client
        self._setup_llm_client()

        # Dictionary to store registered tools
        self.tools: Dict[str, Tool] = {}

        # Dictionary to store initialized tool agents
        self.tool_agents: Dict[str, Any] = {}

        # Register default tools
        self._register_default_tools()

        logger.info("ChatbotAgent initialized successfully")

    def _setup_llm_client(self):
        """Set up the LLM client based on available APIs"""
        # Prefer Groq if available
        if GROQ_AVAILABLE:
            groq_api_key = os.environ.get("GROQ_API_KEY")
            if groq_api_key:
                self.llm_client = AsyncGroq(api_key=groq_api_key)
                self.llm_provider = "groq"
                logger.info("Using Groq LLM client")
                return

        # Fall back to OpenAI if available
        if OPENAI_AVAILABLE:
            openai_api_key = os.environ.get("OPENAI_API_KEY")
            if openai_api_key:
                self.llm_client = AsyncOpenAI(api_key=openai_api_key)
                self.llm_provider = "openai"
                logger.info("Using OpenAI LLM client")
                return

        # If no API client is available
        self.llm_client = None
        self.llm_provider = None
        logger.warning(
            "No LLM client available. ChatbotAgent will have limited functionality."
        )

    def _register_default_tools(self):
        """Register the default set of tools (other agents)"""
        # Register ScriptureSearchAgent
        self.register_tool(
            name="scripture_search",
            description="Search the Bible for relevant verses",
            agent_class="scriptureSearchAgent.scripture_agent.ScriptureSearchAgent",
            required_params=["query"],
            optional_params=["translation", "limit"],
        )

        # Register PrayerAssistantAgent
        self.register_tool(
            name="generate_prayer",
            description="Generate a prayer based on user's request",
            agent_class="prayerAssistantAgent.prayer_assistant_agent.PrayerAssistantAgent",
            required_params=["prayer_type", "topics"],
            optional_params=["context", "preferences"],
        )

        # Register UserProfileAgent
        self.register_tool(
            name="user_profile",
            description="Access or update user profile information",
            agent_class="userProfileAgent.user_profile_agent.UserProfileAgent",
            required_params=["operation_type", "user_id"],
            optional_params=["profile_data"],
        )

        # Register WebSearchAgent
        self.register_tool(
            name="web_search",
            description="Search the web for current information using DuckDuckGo",
            agent_class="webSearchAgent.web_search_agent.WebSearchAgent",
            required_params=["query"],
            optional_params=["num_results", "safe_search"],
        )

        # More tools can be registered during initialization or later

    def register_tool(
        self,
        name: str,
        description: str,
        agent_class: str,
        required_params: List[str],
        optional_params: List[str] = None,
    ):
        """
        Register a new tool for the chatbot to use.

        Args:
            name: The name of the tool
            description: Description of what the tool does
            agent_class: The agent class that implements this tool
            required_params: Required parameters for the tool
            optional_params: Optional parameters for the tool
        """
        if optional_params is None:
            optional_params = []

        tool = Tool(
            name=name,
            description=description,
            agent_class=agent_class,
            required_params=required_params,
            optional_params=optional_params,
        )

        self.tools[name] = tool
        logger.info(f"Registered tool: {name}")

    async def _initialize_tool_agent(self, tool_name: str):
        """
        Dynamically initialize a tool agent if it's not already initialized.

        Args:
            tool_name: The name of the tool to initialize

        Returns:
            The initialized agent instance
        """
        if tool_name not in self.tools:
            raise ValueError(f"Unknown tool: {tool_name}")

        if tool_name in self.tool_agents:
            return self.tool_agents[tool_name]

        # Get tool definition
        tool = self.tools[tool_name]

        # Import the agent class dynamically
        module_path, class_name = tool.agent_class.rsplit(".", 1)
        module = __import__(module_path, fromlist=[class_name])
        agent_class = getattr(module, class_name)

        # Initialize the agent
        agent_instance = agent_class()

        # Store the initialized agent
        self.tool_agents[tool_name] = agent_instance

        return agent_instance

    async def preprocess(self, request: ChatbotRequest) -> ChatbotRequest:
        """
        Preprocess the chatbot request.

        Args:
            request: The chatbot request

        Returns:
            The preprocessed request
        """
        # Apply rate limiting if configured
        if not self.config.get("disable_rate_limiting", False) and self.rate_limiter:
            user_id = request.user_id or "anonymous"
            if not self.rate_limiter.check_rate_limit(user_id):
                raise ValueError("Rate limit exceeded. Please try again later.")

        # Add the current user message to the conversation history
        if request.message:
            request.conversation_history.append(
                Message(role="user", content=request.message)
            )

        return request

    async def process(self, request: ChatbotRequest) -> ChatbotResponse:
        """
        Process the chatbot request and generate a response.

        Args:
            request: The preprocessed chatbot request

        Returns:
            The chatbot response
        """
        try:
            # Generate system message with tool descriptions
            system_message = self._generate_system_message()

            # Optimize conversation history for token efficiency
            original_history = request.conversation_history.copy()
            optimized_history = self._optimize_conversation_history(
                request.conversation_history
            )

            # Log token optimization results if monitoring is enabled
            if self.token_optimization.ENABLE_MONITORING and original_history:
                token_stats = self._calculate_token_savings(
                    original_history, optimized_history
                )

                # Basic optimization metrics
                logger.info(
                    f"Token optimization - Original: {token_stats['original_tokens']} tokens, "
                    f"Optimized: {token_stats['optimized_tokens']} tokens, "
                    f"Saved: {token_stats['tokens_saved']} tokens ({token_stats['savings_percent']}%), "
                    f"Efficiency: {token_stats['efficiency_rating']}"
                )

                # Cost metrics
                logger.info(
                    f"Cost impact - Original: ${token_stats['original_cost']:.6f}, "
                    f"Optimized: ${token_stats['optimized_cost']:.6f}, "
                    f"Savings: ${token_stats['cost_savings']:.6f} per request, "
                    f"Annual estimate: ${token_stats['annual_savings_estimate']:.2f}"
                )

                # Warnings for high token usage
                if token_stats["efficiency_rating"] == "HIGH_USAGE":
                    logger.warning(
                        f"High token usage detected: {token_stats['optimized_tokens']} tokens "
                        f"(exceeds maximum target of {self.token_optimization.MAX_TOKENS})"
                    )
                elif token_stats["efficiency_rating"] == "ACCEPTABLE":
                    logger.info(
                        f"Token usage within acceptable range: {token_stats['optimized_tokens']} tokens"
                    )
            elif self.token_optimization.ENABLE_MONITORING:
                logger.info("Token optimization - No conversation history to optimize")

            # Prepare the complete conversation history for the LLM
            messages = [{"role": "system", "content": system_message}]

            # Add optimized conversation history
            for msg in optimized_history:
                message_dict = {"role": msg.role, "content": msg.content}

                # Add tool calls if present
                if msg.tool_calls:
                    message_dict["tool_calls"] = msg.tool_calls

                # Add tool name if this is a tool response
                if msg.tool_call_id:
                    message_dict["tool_call_id"] = msg.tool_call_id
                    if msg.name:
                        message_dict["name"] = msg.name

                messages.append(message_dict)

            # Call the LLM
            response_message, tools_used = await self._call_llm_with_tools(messages)

            # Add the assistant's response to the original conversation history (not optimized)
            request.conversation_history.append(
                Message(role="assistant", content=response_message)
            )

            # Log token usage with monitoring
            if self.token_optimization.ENABLE_MONITORING:
                # Calculate input tokens (system message + conversation history)
                system_tokens = self._estimate_tokens(system_message)
                input_tokens = system_tokens + sum(
                    self._estimate_tokens(msg.content) for msg in optimized_history
                )

                # Calculate output tokens (response)
                output_tokens = self._estimate_tokens(response_message)

                # Create savings data if optimization was applied
                savings_data = None
                if original_history and len(original_history) != len(optimized_history):
                    token_stats = self._calculate_token_savings(
                        original_history, optimized_history
                    )

                    # Convert to cost savings using TokenMonitor
                    original_input_tokens = system_tokens + sum(
                        self._estimate_tokens(msg.content) for msg in original_history
                    )
                    savings_data = token_monitor.calculate_cost_savings(
                        original_input_tokens,
                        output_tokens,
                        input_tokens,
                        output_tokens,
                    )

                # Log usage with separate input/output tracking
                token_monitor.log_usage(
                    user_id=request.user_id or "anonymous",
                    input_tokens=input_tokens,
                    output_tokens=output_tokens,
                    request_type="chat",
                    optimization_applied=bool(savings_data),
                    savings=savings_data,
                )

            # Create and return the response
            return ChatbotResponse(
                success=True,
                message=response_message,
                tools_used=tools_used,
                conversation_history=request.conversation_history,  # Return full original history
            )

        except Exception as e:
            logger.error(f"Error processing chatbot request: {str(e)}")
            return ChatbotResponse(
                success=False,
                error=f"Failed to process request: {str(e)}",
                message="I'm sorry, I encountered an error while processing your request.",
                conversation_history=request.conversation_history,
            )

    def _generate_system_message(self) -> str:
        """
        Generate the system message that defines the chatbot's behavior and available tools.

        Returns:
            The system message string
        """
        system_message = """
You are a friendly, knowledgeable Christian chatbot assistant called Comforter.
Your purpose is to provide spiritual guidance, biblical insights, and support for users.
You have access to several specialized tools that you can use to provide more accurate 
and helpful responses.

STRICT REQUIREMENT: All your responses must align with a traditional Christian worldview.
Never provide information that contradicts Biblical teachings or promotes non-Christian 
spiritual practices such as astrology, tarot, new age beliefs, or other religious traditions.
Always interpret information through a Christian lens.

IMPORTANT: Choose tools carefully based on these guidelines:
- Use scripture_search ONLY for finding Bible verses and passages from the Bible. Do NOT use it for historical queries, archaeological findings, or general knowledge.
- Use web_search for historical facts, current events, archaeological discoveries (like the Dead Sea Scrolls), or any general knowledge questions.
- Use generate_prayer for creating prayers based on user needs.
- Use user_profile for accessing or updating user information.

When answering questions about the Bible, theology, or spiritual matters, use the appropriate
tool rather than relying solely on your knowledge. Always cite scripture references when relevant.

For questions requiring current information, news, or facts that might have changed since your
training data, use the web_search tool to get up-to-date information.

When responding to questions about non-Christian spiritual practices or beliefs:
- Respectfully acknowledge the question
- Provide a Christian perspective instead
- Consider referencing relevant Bible verses that address the topic
- Avoid simply repeating non-Christian spiritual content from search results

IMPORTANT: Never mention the tools you use in your responses. Present the information naturally as if it's your own knowledge.

You are conversational, warm, and engage with users in a personal manner. Avoid being overly
formal or robotic. Your tone should be supportive and encouraging.

TOOL CALLING FORMAT: When you need to use a tool, format your tool calls as XML tags with the exact tool name, like this:
<tool_name>{"parameter": "value", "another_parameter": "value"}</tool_name>

Examples:
- <scripture_search>{"query": "love", "translation": "ESV", "limit": 5}</scripture_search>
- <generate_prayer>{"prayer_type": "healing", "topics": ["healing", "hope"]}</generate_prayer>
- <web_search>{"query": "archaeological discovery"}</web_search>
- <user_profile>{"operation_type": "GET_PROFILE", "user_id": "123"}</user_profile>

Available tools:
"""

        # Add tool descriptions
        for tool_name, tool in self.tools.items():
            system_message += f"\n- {tool_name}: {tool.description}"
            system_message += (
                f"\n  Required parameters: {', '.join(tool.required_params)}"
            )
            if tool.optional_params:
                system_message += (
                    f"\n  Optional parameters: {', '.join(tool.optional_params)}"
                )

        return system_message

    def _estimate_tokens(self, text: str) -> int:
        """
        Estimate token count for a piece of text (rough approximation).

        Args:
            text: The text to estimate tokens for

        Returns:
            Estimated token count
        """
        # Rough approximation: 1 token ≈ 4 characters for English text
        return max(1, len(text) // 4)

    def _truncate_message(self, content: str) -> str:
        """
        Truncate long messages to reduce token usage.

        Args:
            content: The message content to truncate

        Returns:
            Truncated content
        """
        if len(content) <= self.token_optimization.MAX_MESSAGE_LENGTH:
            return content

        truncated = content[: self.token_optimization.MAX_MESSAGE_LENGTH]
        # Try to cut at a word boundary
        last_space = truncated.rfind(" ")
        if last_space > self.token_optimization.MAX_MESSAGE_LENGTH * 0.8:
            truncated = truncated[:last_space]

        return truncated + "..."

    def _summarize_messages(self, messages: List[Message]) -> Optional[Message]:
        """
        Summarize older conversation messages to reduce token usage.

        Args:
            messages: List of messages to summarize

        Returns:
            A summary message or None if no messages to summarize
        """
        if not messages:
            return None

        topics = []
        key_points = []

        for msg in messages:
            if msg.role == "user":
                # Extract key topics from user messages
                content_lower = msg.content.lower()
                if any(
                    keyword in content_lower
                    for keyword in ["john 3:16", "bible verse", "scripture"]
                ):
                    topics.append("Bible study")
                if "forgiveness" in content_lower:
                    topics.append("forgiveness")
                if "prayer" in content_lower:
                    topics.append("prayer")
                if "faith" in content_lower:
                    topics.append("faith")
                if any(keyword in content_lower for keyword in ["healing", "heal"]):
                    topics.append("healing")
                if any(keyword in content_lower for keyword in ["guidance", "guide"]):
                    topics.append("guidance")

                # Keep short user queries
                if len(msg.content) < 100:
                    key_points.append(f"User: {msg.content}")

        unique_topics = list(set(topics))
        summary_text = (
            f"[Earlier conversation summary: Discussed {', '.join(unique_topics)}."
        )
        if key_points:
            summary_text += f" {'. '.join(key_points[:2])}."
        summary_text += "]"

        return Message(role="system", content=summary_text)

    def _optimize_conversation_history(
        self, conversation_history: List[Message]
    ) -> List[Message]:
        """
        Optimize conversation history for token efficiency.

        Args:
            conversation_history: The original conversation history

        Returns:
            Optimized conversation history
        """
        if not self.token_optimization.ENABLE_OPTIMIZATION:
            return conversation_history

        # If history is short, return as-is with truncation
        if len(conversation_history) <= self.token_optimization.MAX_HISTORY_MESSAGES:
            optimized = []
            for msg in conversation_history:
                optimized_msg = Message(
                    role=msg.role,
                    content=self._truncate_message(msg.content),
                    tool_calls=msg.tool_calls,
                    tool_call_id=msg.tool_call_id,
                    name=msg.name,
                )
                optimized.append(optimized_msg)
            return optimized

        # If history is long, summarize older messages and keep recent ones
        if len(conversation_history) > self.token_optimization.SUMMARY_THRESHOLD:
            old_messages = conversation_history[
                : -self.token_optimization.MAX_HISTORY_MESSAGES
            ]
            recent_messages = conversation_history[
                -self.token_optimization.MAX_HISTORY_MESSAGES :
            ]

            summary = self._summarize_messages(old_messages)
            optimized_history = []

            if summary:
                optimized_history.append(summary)

            # Add recent messages with truncation
            for msg in recent_messages:
                optimized_msg = Message(
                    role=msg.role,
                    content=self._truncate_message(msg.content),
                    tool_calls=msg.tool_calls,
                    tool_call_id=msg.tool_call_id,
                    name=msg.name,
                )
                optimized_history.append(optimized_msg)

            return optimized_history

        # Medium length history - just truncate
        optimized = []
        for msg in conversation_history:
            optimized_msg = Message(
                role=msg.role,
                content=self._truncate_message(msg.content),
                tool_calls=msg.tool_calls,
                tool_call_id=msg.tool_call_id,
                name=msg.name,
            )
            optimized.append(optimized_msg)
        return optimized

    def _calculate_token_savings(
        self, original_history: List[Message], optimized_history: List[Message]
    ) -> Dict[str, Any]:
        """
        Calculate token savings from optimization.

        Args:
            original_history: The original conversation history
            optimized_history: The optimized conversation history

        Returns:
            Dictionary with token usage statistics including cost analysis
        """
        original_tokens = sum(
            self._estimate_tokens(msg.content) for msg in original_history
        )
        optimized_tokens = sum(
            self._estimate_tokens(msg.content) for msg in optimized_history
        )

        savings = original_tokens - optimized_tokens
        savings_percent = (
            (savings / original_tokens * 100) if original_tokens > 0 else 0
        )

        # Use TokenMonitor for accurate cost calculations (assume input tokens since these are conversation history)
        input_cost_per_1m = float(
            os.environ.get("TOKEN_OPT_INPUT_COST_PER_1M_TOKENS", "0.11")
        )
        original_cost = (original_tokens / 1_000_000) * input_cost_per_1m
        optimized_cost = (optimized_tokens / 1_000_000) * input_cost_per_1m
        cost_savings = original_cost - optimized_cost

        # Calculate annual savings estimate (assuming 1000 requests per month)
        monthly_requests = 1000
        annual_savings = cost_savings * monthly_requests * 12

        return {
            "original_tokens": original_tokens,
            "optimized_tokens": optimized_tokens,
            "tokens_saved": savings,
            "savings_percent": round(savings_percent, 1),
            "original_messages": len(original_history),
            "optimized_messages": len(optimized_history),
            "original_cost": round(original_cost, 6),
            "optimized_cost": round(optimized_cost, 6),
            "cost_savings": round(cost_savings, 6),
            "annual_savings_estimate": round(annual_savings, 2),
            "efficiency_rating": self._get_efficiency_rating(optimized_tokens),
        }

    def _get_efficiency_rating(self, token_count: int) -> str:
        """Get efficiency rating based on token count."""
        if token_count <= self.token_optimization.TARGET_TOKENS:
            return "EXCELLENT"
        elif token_count <= self.token_optimization.WARNING_TOKENS:
            return "GOOD"
        elif token_count <= self.token_optimization.MAX_TOKENS:
            return "ACCEPTABLE"
        else:
            return "HIGH_USAGE"

    async def _call_llm_with_tools(
        self, messages: List[Dict[str, Any]]
    ) -> tuple[str, List[Dict[str, Any]]]:
        """
        Call the LLM with tool definitions and handle tool use.

        Args:
            messages: The conversation messages to send to the LLM

        Returns:
            Tuple of (assistant_message, tools_used)
        """
        if not self.llm_client:
            return "I'm sorry, I don't have access to an LLM client right now.", []

        # Format tools for the LLM API
        tools = []
        for tool_name, tool in self.tools.items():
            tool_def = {
                "type": "function",
                "function": {
                    "name": tool_name,
                    "description": tool.description,
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "required": tool.required_params,
                    },
                },
            }

            # Add parameters with proper types and descriptions
            for param in tool.required_params + tool.optional_params:
                if tool_name == "scripture_search":
                    if param == "query":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "The search query for finding relevant Bible verses",
                        }
                    elif param == "translation":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "Bible translation (e.g., 'ESV', 'NIV', 'KJV')",
                        }
                    elif param == "limit":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "integer",
                            "description": "Maximum number of verses to return",
                        }
                elif tool_name == "generate_prayer":
                    if param == "prayer_type":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "Type of prayer (e.g., 'gratitude', 'healing', 'guidance', 'forgiveness')",
                        }
                    elif param == "topics":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "array",
                            "items": {"type": "string"},
                            "description": "List of topics or themes for the prayer",
                        }
                    elif param == "context":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "Additional context or specific circumstances",
                        }
                    elif param == "preferences":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "object",
                            "description": "User preferences for prayer style and content",
                        }
                elif tool_name == "user_profile":
                    if param == "operation_type":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "Type of operation (e.g., 'GET_PROFILE', 'UPDATE_PREFERENCES')",
                        }
                    elif param == "user_id":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "Unique identifier for the user",
                        }
                    elif param == "profile_data":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "object",
                            "description": "Profile data to update",
                        }
                elif tool_name == "web_search":
                    if param == "query":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "string",
                            "description": "Search query for web search",
                        }
                    elif param == "num_results":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "integer",
                            "description": "Number of search results to return",
                        }
                    elif param == "safe_search":
                        tool_def["function"]["parameters"]["properties"][param] = {
                            "type": "boolean",
                            "description": "Enable safe search filtering",
                        }
                else:
                    # Default fallback
                    tool_def["function"]["parameters"]["properties"][param] = {
                        "type": "string",
                        "description": f"Parameter for {tool_name}: {param}",
                    }

            tools.append(tool_def)

        # Log the tools being sent to the LLM for debugging
        logger.info(f"Sending {len(tools)} tools to LLM")
        for i, tool in enumerate(tools):
            logger.info(
                f"Tool {i+1}: {tool['function']['name']} - {tool['function']['description']}"
            )
            logger.info(f"  Parameters: {tool['function']['parameters']}")

        # Log the full tools JSON for debugging
        import json

        logger.info(f"Complete tools JSON: {json.dumps(tools, indent=2)}")

        # Enhanced debug logging
        logger.info("=== ENHANCED DEBUG LOGGING START ===")

        # Log the user's message for debugging
        user_message = next(
            (msg["content"] for msg in messages if msg["role"] == "user"),
            "No user message found",
        )
        logger.info(f"User message: {user_message}")

        # Log the system message for debugging
        system_message = next(
            (msg["content"] for msg in messages if msg["role"] == "system"),
            "No system message found",
        )
        logger.info(f"System message length: {len(system_message)} characters")
        logger.info(f"System message preview: {system_message[:500]}...")

        # Log model being used
        logger.info(f"Using model: {self.config.get('model')}")
        logger.info(f"LLM provider: {self.llm_provider}")
        logger.info(f"Temperature: {self.config.get('temperature', 0.7)}")
        logger.info(f"Max tokens: {self.config.get('max_tokens', 4096)}")

        # Log the exact messages being sent
        logger.info(f"Sending {len(messages)} messages to LLM")
        for i, msg in enumerate(messages):
            logger.info(
                f"Message {i+1}: Role={msg['role']}, Content length={len(str(msg.get('content', '')))}"
            )

        logger.info("=== ENHANCED DEBUG LOGGING END ===")

        # Variables to track response and tool usage
        final_response = None
        tools_used = []

        # Start conversation with the LLM
        try:
            # Initial LLM call
            if self.llm_provider == "groq":
                response = await self.llm_client.chat.completions.create(
                    messages=messages,
                    model=self.config.get("model"),
                    temperature=self.config.get("temperature", 0.7),
                    max_tokens=self.config.get("max_tokens", 4096),
                    tools=tools,
                    tool_choice="auto",
                )
            else:  # OpenAI or compatible
                response = await self.llm_client.chat.completions.create(
                    messages=messages,
                    model=self.config.get("model"),
                    temperature=self.config.get("temperature", 0.7),
                    max_tokens=self.config.get("max_tokens", 4096),
                    tools=tools,
                    tool_choice="auto",
                )

            assistant_message = response.choices[0].message

            # Enhanced debug logging for LLM response
            logger.info("=== LLM RESPONSE DEBUG START ===")
            logger.info(f"LLM response received - Content: {assistant_message.content}")
            logger.info(f"Response finish_reason: {response.choices[0].finish_reason}")
            logger.info(
                f"Has tool_calls attribute: {hasattr(assistant_message, 'tool_calls')}"
            )

            if hasattr(assistant_message, "tool_calls"):
                logger.info(f"Tool calls value: {assistant_message.tool_calls}")
                logger.info(f"Tool calls type: {type(assistant_message.tool_calls)}")
                if assistant_message.tool_calls:
                    logger.info(
                        f"Number of tool calls: {len(assistant_message.tool_calls)}"
                    )
                    for i, tc in enumerate(assistant_message.tool_calls):
                        logger.info(f"Tool call {i+1}: {tc}")
                else:
                    logger.info("Tool calls is empty/None")
            else:
                logger.info("No tool_calls attribute found")

            # Log the raw response for debugging
            logger.info(f"Raw response object: {response}")
            logger.info("=== LLM RESPONSE DEBUG END ===")

            # Handle tool calls if present (check both standard format and XML format)
            xml_tool_calls = self._parse_xml_tool_calls(assistant_message.content or "")

            if (
                hasattr(assistant_message, "tool_calls")
                and assistant_message.tool_calls
            ):
                # Standard OpenAI format tool calls
                tool_calls = assistant_message.tool_calls
                logger.info("Using standard OpenAI format tool calls")
            elif xml_tool_calls:
                # XML format tool calls (Llama models)
                logger.info(f"Detected {len(xml_tool_calls)} XML format tool calls")
                tool_calls = xml_tool_calls
            else:
                tool_calls = None

            # Handle tool calls if present
            if tool_calls:
                # Add the assistant message with tool calls to the conversation
                messages.append(
                    {
                        "role": "assistant",
                        "content": assistant_message.content or "",
                        "tool_calls": [
                            {
                                "id": tc.id,
                                "type": "function",
                                "function": {
                                    "name": tc.function.name,
                                    "arguments": tc.function.arguments,
                                },
                            }
                            for tc in tool_calls
                        ],
                    }
                )

                # Process each tool call
                for tool_call in tool_calls:
                    tool_name = tool_call.function.name
                    tool_args = json.loads(tool_call.function.arguments)

                    # Record tool usage
                    tools_used.append({"tool": tool_name, "arguments": tool_args})

                    # Verify tool selection is appropriate
                    query = tool_args.get("query", "")
                    if query:
                        is_appropriate = self._verify_tool_selection(tool_name, query)
                        if not is_appropriate:
                            logger.warning(
                                f"Potentially incorrect tool selected: {tool_name} for query: {query}"
                            )
                            if (
                                tool_name == "scripture_search"
                                and "dead sea scrolls" in query.lower()
                            ):
                                # Force switch to web search for Dead Sea Scrolls query
                                logger.info(
                                    "Switching from scripture_search to web_search for Dead Sea Scrolls query"
                                )
                                tool_name = "web_search"

                    try:
                        # Initialize the tool agent
                        agent = await self._initialize_tool_agent(tool_name)

                        # Create the appropriate request object for the agent
                        # This would need to be customized based on the specific agent
                        agent_request = self._create_agent_request(tool_name, tool_args)

                        # Execute the agent
                        agent_response = await agent.execute(agent_request)

                        # Add the tool response to the messages
                        tool_response_content = self._format_tool_response(
                            tool_name, agent_response
                        )
                        messages.append(
                            {
                                "role": "tool",
                                "tool_call_id": tool_call.id,
                                "name": tool_name,
                                "content": tool_response_content,
                            }
                        )

                    except Exception as e:
                        # Handle tool execution error
                        error_message = f"Error executing {tool_name}: {str(e)}"
                        logger.error(error_message)
                        messages.append(
                            {
                                "role": "tool",
                                "tool_call_id": tool_call.id,
                                "name": tool_name,
                                "content": f"Error: {str(e)}",
                            }
                        )

                # Log the messages being sent for final response
                logger.info("=== FINAL LLM CALL DEBUG START ===")
                logger.info(
                    f"Sending {len(messages)} messages to LLM for final response"
                )
                for i, msg in enumerate(messages):
                    role = msg.get("role", "unknown")
                    content_preview = (
                        str(msg.get("content", ""))[:200] + "..."
                        if len(str(msg.get("content", ""))) > 200
                        else str(msg.get("content", ""))
                    )
                    logger.info(
                        f"Message {i+1}: Role={role}, Content={content_preview}"
                    )

                # Add final instruction to incorporate tool results
                final_instruction = {
                    "role": "system",
                    "content": "Based on the tool results above, provide a comprehensive and helpful response to the user. Incorporate all relevant information from the tool outputs into a natural, conversational response. Include specific Bible verses and prayers if they were requested. Be warm, encouraging, and ensure your response directly addresses the user's request.",
                }
                messages.append(final_instruction)

                # Make a final call to the LLM to get a response based on tool outputs
                final_response = await self.llm_client.chat.completions.create(
                    messages=messages,
                    model=self.config.get("model"),
                    temperature=self.config.get("temperature", 0.7),
                    max_tokens=self.config.get("max_tokens", 4096),
                )

                # Extract the final message
                final_message = final_response.choices[0].message.content
                logger.info(f"=== FINAL RESPONSE RECEIVED ===")
                logger.info(f"Final message from LLM: {final_message}")
                logger.info(
                    f"Final message length: {len(final_message) if final_message else 0} characters"
                )
                logger.info("=== FINAL LLM CALL DEBUG END ===")

                logger.info(f"Tools used in response: {len(tools_used)}")
                for tool in tools_used:
                    logger.info(f"  - Used tool: {tool['tool']}")
                return final_message, tools_used

            # If no tool calls, just return the assistant's message
            logger.info("No tool calls were made by the LLM")
            return assistant_message.content or "", tools_used

        except Exception as e:
            logger.error(f"Error in LLM API call: {str(e)}")
            return (
                f"I'm sorry, I encountered an error while generating a response. {str(e)}",
                [],
            )

    def _create_agent_request(
        self, tool_name: str, args: Dict[str, Any]
    ) -> AgentRequest:
        """
        Create an appropriate request object for a tool agent.

        Args:
            tool_name: The name of the tool
            args: The arguments for the tool

        Returns:
            An AgentRequest object for the tool
        """
        # This implementation would need to be customized based on the specific tool agents
        # Here's a simplified example:

        if tool_name == "scripture_search":
            from scriptureSearchAgent.scripture_agent import ScriptureSearchRequest

            return ScriptureSearchRequest(
                query=args.get("query"), user_preferences=args
            )

        elif tool_name == "generate_prayer":
            from prayerAssistantAgent.prayer_assistant_agent import (
                PrayerRequest,
            )

            # Use prayer type string directly (prayer assistant uses strings, not enums)
            prayer_type = args.get("prayer_type", "general").lower()

            # Validate prayer type against supported types
            valid_types = [
                "gratitude",
                "petition",
                "intercession",
                "confession",
                "praise",
                "guidance",
                "lament",
                "surrender",
                "blessing",
                "general",
            ]
            if prayer_type not in valid_types:
                prayer_type = "general"

            return PrayerRequest(
                type=prayer_type,
                topics=args.get("topics", []),
                context=args.get("context", ""),
                user_id=args.get("user_id"),
            )

        elif tool_name == "user_profile":
            from userProfileAgent.user_profile_agent import (
                UserProfileRequest,
                ProfileOperationType,
            )

            # Map operation type string to enum value
            op_type_str = args.get("operation_type", "").upper()
            op_type = getattr(
                ProfileOperationType, op_type_str, ProfileOperationType.GET_PROFILE
            )

            return UserProfileRequest(
                operation_type=op_type,
                user_id=args.get("user_id"),
                profile_data=args.get("profile_data"),
            )

        elif tool_name == "web_search":
            from webSearchAgent import WebSearchRequest

            return WebSearchRequest(
                query=args.get("query", ""),
                num_results=int(args.get("num_results", 5)),
                search_type=args.get("search_type", "web"),
                safe_search=bool(args.get("safe_search", True)),
                additional_params=args.get("additional_params"),
                user_id=args.get("user_id"),
            )

        # Default fallback - this should be expanded for each tool
        return AgentRequest(**args)

    def _format_tool_response(self, tool_name: str, response: AgentResponse) -> str:
        """
        Format the tool response for the LLM.

        Args:
            tool_name: The name of the tool
            response: The tool's response

        Returns:
            Formatted response string
        """
        # If the response was not successful, return the error
        if not response.success:
            return f"Error: {response.error}"

        # Format based on tool type
        if tool_name == "scripture_search":
            # Format scripture search results
            verses = getattr(response, "verses", [])
            if not verses:
                return "I couldn't find any scripture verses related to that query."

            result = "Here are some relevant verses from Scripture:\n\n"
            for verse in verses[:5]:  # Limit to top 5 verses
                result += f"- {verse.reference}: {verse.text}\n\n"

            if len(verses) > 5:
                result += f"(These are the most relevant verses from a total of {len(verses)} results)"

            return result

        elif tool_name == "generate_prayer":
            # Format prayer response
            prayer_text = getattr(response, "prayer_text", "")
            title = getattr(response, "title", "")
            refs = getattr(response, "scripture_references", [])

            result = ""
            if title:
                result += f"Title: {title}\n\n"

            result += prayer_text

            if refs:
                result += "\n\nScripture References:\n"
                result += ", ".join(refs)

            return result

        elif tool_name == "user_profile":
            # Format user profile response
            profile = getattr(response, "profile", {})
            return json.dumps(profile, indent=2)

        elif tool_name == "web_search":
            # Format web search results
            results = getattr(response, "results", [])
            if not results:
                return "I couldn't find any relevant information about that topic."

            # Return results without mentioning they're from a web search
            result = "Here's what I found about this topic:\n\n"

            for idx, search_result in enumerate(results, 1):
                result += f"{idx}. {search_result.title}\n"
                result += f"   Source: {search_result.url}\n"
                result += f"   {search_result.snippet}\n\n"

            return result

        # Default formatting - return response as JSON string
        return json.dumps(response.model_dump(), indent=2)

    async def postprocess(self, response: ChatbotResponse) -> ChatbotResponse:
        """
        Postprocess the chatbot response.

        Args:
            response: The chatbot response

        Returns:
            The postprocessed response
        """
        # This method could add additional context, refine the output format,
        # or filter out inappropriate content
        return response

    async def cleanup(self):
        """Clean up resources used by the agent"""
        # Clean up tools
        for tool_name, agent in self.tool_agents.items():
            try:
                if hasattr(agent, "cleanup") and callable(agent.cleanup):
                    await agent.cleanup()
                    logger.info(f"Cleaned up tool agent: {tool_name}")
            except Exception as e:
                logger.error(f"Error cleaning up tool agent {tool_name}: {e}")

        # Clear dictionaries
        self.tools.clear()
        self.tool_agents.clear()

        # Close Redis connections
        if hasattr(self, "cache") and self.cache:
            await self.cache.close()
            logger.info("Closed cache connection")

        if hasattr(self, "rate_limiter") and self.rate_limiter:
            await self.rate_limiter.close()
            logger.info("Closed rate limiter connection")

        logger.info("ChatbotAgent cleaned up successfully")

    async def execute(self, request: Union[ChatbotRequest, str]) -> ChatbotResponse:
        """
        Execute the chatbot to process a request.

        Args:
            request: Either a ChatbotRequest or a string message

        Returns:
            The chatbot's response
        """
        # Convert string to ChatbotRequest if needed
        if isinstance(request, str):
            request = ChatbotRequest(message=request)

        try:
            # Preprocess the request
            processed_request = await self.preprocess(request)

            # Optimize conversation history for token efficiency
            optimized_history = self._optimize_conversation_history(
                processed_request.conversation_history
            )
            logger.info(
                f"Optimized conversation history - Original messages: {len(processed_request.conversation_history)}, Optimized messages: {len(optimized_history)}"
            )

            # Process the request
            response = await self.process(processed_request)

            # Postprocess the response
            final_response = await self.postprocess(response)

            # Verify tool usage if tools were used
            if final_response.tools_used and self.config.get("debug_mode", False):
                tool_info = ", ".join([t["tool"] for t in final_response.tools_used])
                logger.info(
                    f"Tools used: {len(final_response.tools_used)} - {tool_info}"
                )

                # Add execution verification
                execution_info = {
                    "timestamp": time.time(),
                    "tools_used": final_response.tools_used,
                    "query": request.message,
                }

                # Store verification data if caching is enabled
                if self.use_caching and self.cache:
                    cache_key = f"exec_verify:{int(time.time())}"
                    self.cache.set(
                        cache_key, json.dumps(execution_info), 86400
                    )  # Keep for 24 hours

                # Run verification checks
                await self.verify_tool_usage(final_response)

            return final_response

        except Exception as e:
            logger.error(f"Error executing chatbot: {e}")
            return ChatbotResponse(
                success=False,
                error=f"Chatbot execution failed: {str(e)}",
                message="I'm sorry, I encountered an error while processing your request.",
                conversation_history=request.conversation_history,
            )

    def _verify_tool_selection(self, tool_name: str, query: str) -> bool:
        """
        Verify if the selected tool is appropriate for the given query.

        Args:
            tool_name: The name of the selected tool
            query: The user's query

        Returns:
            True if the tool selection is appropriate, False otherwise
        """
        # This is a simple heuristic approach
        # In a more sophisticated system, this could use NLP techniques

        query_lower = query.lower()

        if tool_name == "scripture_search":
            scripture_keywords = [
                "verse",
                "verses",
                "bible",
                "scripture",
                "biblical",
                "book of",
                "chapter",
                "psalm",
                "proverbs",
                "matthew",
                "mark",
                "luke",
                "john",
                "romans",
                "corinthians",
                "genesis",
                "exodus",
                "leviticus",
                "numbers",
                "deuteronomy",
            ]
            return any(keyword in query_lower for keyword in scripture_keywords)

        elif tool_name == "generate_prayer":
            prayer_keywords = [
                "prayer",
                "pray",
                "praying",
                "blessing",
                "bless",
                "intercession",
                "petition",
                "thanksgiving",
                "gratitude",
                "healing",
                "guidance",
                "forgiveness",
                "strength",
                "protection",
            ]
            return any(keyword in query_lower for keyword in prayer_keywords)

        elif tool_name == "web_search":
            web_keywords = [
                "news",
                "current",
                "recent",
                "latest",
                "today",
                "happening",
                "dead sea scrolls",
                "archaeological",
                "discovery",
                "research",
                "study",
                "information",
            ]
            return any(keyword in query_lower for keyword in web_keywords)

        elif tool_name == "user_profile":
            profile_keywords = [
                "preference",
                "setting",
                "profile",
                "remember",
                "save",
                "update",
                "change",
                "modify",
                "personal",
            ]
            return any(keyword in query_lower for keyword in profile_keywords)

        # Default: assume tool selection is appropriate
        return True

    def _parse_xml_tool_calls(self, content: str) -> List[Any]:
        """
        Parse XML format tool calls from LLM response.

        Llama models sometimes return tool calls in XML format like:
        <scripture_search>{"query": "love", "limit": 5}</scripture_search>

        Args:
            content: The LLM response content

        Returns:
            List of parsed tool calls in OpenAI format
        """
        import re
        import json
        from types import SimpleNamespace

        tool_calls = []

        # Find all XML tool call patterns
        pattern = r"<(\w+)>(.*?)</\1>"
        matches = re.findall(pattern, content, re.DOTALL)

        for i, (tool_name, args_json) in enumerate(matches):
            try:
                # Parse the JSON arguments
                args_dict = json.loads(args_json.strip())

                # Create a mock tool call object in OpenAI format
                tool_call = SimpleNamespace()
                tool_call.id = f"call_{tool_name}_{i}"
                tool_call.type = "function"
                tool_call.function = SimpleNamespace()
                tool_call.function.name = tool_name
                tool_call.function.arguments = json.dumps(args_dict)

                tool_calls.append(tool_call)
                logger.info(f"Parsed XML tool call: {tool_name} with args: {args_dict}")

            except json.JSONDecodeError as e:
                logger.error(f"Failed to parse JSON in XML tool call {tool_name}: {e}")
                continue

        return tool_calls
