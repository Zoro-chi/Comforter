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
from typing import Dict, List, Any, Optional, Union, Callable

# Add parent directory to path so we can import modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import BaseAgent and related types
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Import utility modules
from utils.redis import CacheManager, RateLimiter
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
        """
        Initialize the ChatbotAgent.

        Args:
            config: Configuration options for the agent
        """
        # Set default config if None provided
        if config is None:
            config = {
                "model": os.environ.get(
                    "CHATBOT_MODEL", "llama3-8b-8192"
                ),  # Using a model that exists in Groq
                "temperature": float(os.environ.get("CHATBOT_TEMPERATURE", "0.7")),
                "cache_ttl": int(os.environ.get("CACHE_TTL", "3600")),  # 1 hour
                "rate_limit": int(
                    os.environ.get("RATE_LIMIT", "10")
                ),  # 10 requests per minute
                "max_tokens": int(os.environ.get("MAX_TOKENS", "4096")),
                "debug_mode": os.environ.get("DEBUG_MODE", "false").lower() == "true",
            }

        # Initialize the base agent with a name
        super().__init__("chatbot", config)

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

            # Prepare the complete conversation history for the LLM
            messages = [{"role": "system", "content": system_message}]

            # Add conversation history
            for msg in request.conversation_history:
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

            # Add the assistant's response to the conversation history
            request.conversation_history.append(
                Message(role="assistant", content=response_message)
            )

            # Create and return the response
            return ChatbotResponse(
                success=True,
                message=response_message,
                tools_used=tools_used,
                conversation_history=request.conversation_history,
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

            # Add parameters to the tool definition
            for param in tool.required_params + tool.optional_params:
                # This is simplified - in a real implementation, you'd add more type information
                tool_def["function"]["parameters"]["properties"][param] = {
                    "type": "string",
                    "description": f"Parameter for {tool_name}: {param}",
                }

            tools.append(tool_def)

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

            # Handle tool calls if present
            if (
                hasattr(assistant_message, "tool_calls")
                and assistant_message.tool_calls
            ):
                # We have tool calls to process
                tool_calls = assistant_message.tool_calls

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

                # Make a final call to the LLM to get a response based on tool outputs
                final_response = await self.llm_client.chat.completions.create(
                    messages=messages,
                    model=self.config.get("model"),
                    temperature=self.config.get("temperature", 0.7),
                    max_tokens=self.config.get("max_tokens", 4096),
                )

                # Extract the final message
                final_message = final_response.choices[0].message.content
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
                PrayerTypes,
            )

            # Map prayer type string to enum value
            prayer_type_str = args.get("prayer_type", "").upper()
            prayer_type = getattr(PrayerTypes, prayer_type_str, PrayerTypes.GENERAL)

            return PrayerRequest(
                prayer_type=prayer_type,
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
        Verify that the selected tool is appropriate for the query.
        Used primarily for logging purposes.

        Args:
            tool_name: The name of the tool
            query: The query being processed

        Returns:
            True if the tool is appropriate, False otherwise
        """
        # Define patterns for different tools
        scripture_patterns = [
            "bible",
            "verse",
            "scripture",
            "psalm",
            "proverb",
            "gospel",
            "matthew",
            "mark",
            "luke",
            "john",
            "genesis",
            "exodus",
            "leviticus",
            "deuteronomy",
            "revelation",
            "corinthians",
        ]

        web_search_patterns = [
            "recent",
            "latest",
            "current",
            "news",
            "search",
            "research",
            "discovery",
            "history",
            "fact",
            "information",
            "science",
            "archaeolog",
            "find",
            "development",
            "scroll",
            "dead sea",
        ]

        query_lower = query.lower()

        # Verify scripture search
        if tool_name == "scripture_search":
            # If query contains obvious web search terms, suggest web search instead
            if any(pattern in query_lower for pattern in web_search_patterns):
                logger.warning(
                    f"Scripture search was selected for a query that seems better suited for web search: {query}"
                )
                return False

        # Verify web search
        elif tool_name == "web_search":
            # This is generally fine for most queries, but log if it might be scripture-related
            if any(
                pattern in query_lower for pattern in scripture_patterns
            ) and not any(pattern in query_lower for pattern in web_search_patterns):
                logger.info(
                    f"Web search selected for potentially scripture-related query: {query}"
                )

        return True

    async def verify_tool_usage(self, response: ChatbotResponse) -> bool:
        """
        Verify that the tools were actually used as claimed in the response.
        This helps detect when the LLM is fabricating information instead of using tools.

        Args:
            response: The chatbot response to verify

        Returns:
            True if tool usage is verified, False otherwise
        """
        if not response.tools_used:
            # No tools claimed to be used, nothing to verify
            return True

        # Verify each tool used
        for tool_data in response.tools_used:
            tool_name = tool_data.get("tool")
            if not tool_name:
                continue

            # Check that the tool exists
            if tool_name not in self.tools:
                logger.warning(f"Claimed to use non-existent tool: {tool_name}")
                return False

            # Get the arguments passed to the tool
            arguments = tool_data.get("arguments", {})

            # Verify based on tool type
            if tool_name == "web_search":
                # Verify web search was actually performed with claimed query
                query = arguments.get("query", "")
                if not query:
                    continue

                # Could check cache here to see if this query was actually performed
                if self.use_caching and self.cache:
                    cache_key = f"search:{query}:{arguments.get('num_results', 5)}:{arguments.get('search_type', 'web')}"
                    cached_result = self.cache.get(cache_key)
                    if not cached_result:
                        logger.warning(
                            f"No cached result found for web search: {query}"
                        )
                        # This doesn't necessarily mean fabrication, as cache might have expired

        return True
