"""
Orchestrator Agent - Central coordinator for the Comforter AI system.

This agent serves as the main entry point and coordinator for all specialized agents,
providing intelligent request routing, context management, and response aggregation.
It acts as the primary interface between the external API and the specialized agents.
"""

import asyncio
import logging
import os
import sys
import json
import re
from typing import Dict, List, Any, Optional, Union, Set
from datetime import datetime, timedelta
from pydantic import BaseModel, Field
from enum import Enum
import uuid
import time

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import base agent classes
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse
from utils.redis import CacheManager, RateLimiter
from utils.env_loader import load_environment_variables

# Configure logging
logger = logging.getLogger("agent.orchestrator")

# Load environment variables
load_environment_variables("orchestrator")


class RequestType(str, Enum):
    """Types of requests the orchestrator can handle"""

    SCRIPTURE_SEARCH = "scripture_search"
    DEVOTIONAL_CREATION = "devotional_creation"
    COMMENTARY = "commentary"
    PRAYER_GENERATION = "prayer_generation"
    STUDY_GUIDE = "study_guide"
    USER_PROFILE = "user_profile"
    WEB_SEARCH = "web_search"
    MULTI_AGENT = "multi_agent"  # Requests requiring multiple agents
    CONVERSATION = "conversation"  # Natural language conversation
    PERSONALIZED_DEVOTIONAL_CREATION = "personalized_devotional_creation"


class AgentCapability(BaseModel):
    """Represents the capabilities of an agent"""

    name: str
    description: str
    keywords: List[str] = Field(default_factory=list)
    required_params: List[str] = Field(default_factory=list)
    optional_params: List[str] = Field(default_factory=list)
    agent_class: str
    priority: int = 0  # Higher priority agents are preferred


class OrchestratorRequest(AgentRequest):
    """Request model for the OrchestratorAgent"""

    # Primary input - can be natural language or structured request
    query: str = Field(..., description="The user's query or request")

    # Request classification (optional - will be auto-detected if not provided)
    request_type: Optional[RequestType] = Field(None, description="Type of request")

    # User context
    user_id: Optional[str] = Field(None, description="User ID for personalization")
    user_preferences: Optional[Dict[str, Any]] = Field(
        default_factory=dict, description="User preferences"
    )

    # Conversation context
    conversation_history: Optional[List[Dict[str, Any]]] = Field(
        default_factory=list, description="Previous conversation messages"
    )

    # Request routing preferences
    preferred_agents: Optional[List[str]] = Field(
        default_factory=list, description="Preferred agents to use"
    )

    # Response formatting preferences
    format_preference: Optional[str] = Field(
        "standard", description="Response format: standard, detailed, summary"
    )

    # Multi-agent coordination
    enable_multi_agent: bool = Field(
        True, description="Allow coordination between multiple agents"
    )

    # Additional context
    additional_context: Optional[Dict[str, Any]] = Field(
        default_factory=dict, description="Additional context for processing"
    )


class AgentExecution(BaseModel):
    """Represents the execution of a single agent"""

    agent_name: str
    request: Dict[str, Any]
    response: Optional[Dict[str, Any]] = None
    success: bool = False
    error: Optional[str] = None
    execution_time: Optional[float] = None
    timestamp: Optional[datetime] = None


class OrchestratorResponse(AgentResponse):
    """Response model for the OrchestratorAgent"""

    # Primary response content
    response: str = Field(..., description="The primary response content")

    # Request analysis
    detected_request_type: Optional[RequestType] = Field(
        None, description="Detected type of the request"
    )
    confidence_score: Optional[float] = Field(
        None, description="Confidence in request classification"
    )

    # Agent execution details
    agents_used: List[str] = Field(
        default_factory=list, description="List of agents that were executed"
    )
    agent_executions: List[AgentExecution] = Field(
        default_factory=list, description="Detailed execution information"
    )

    # Aggregated data from agents
    scripture_references: Optional[List[str]] = Field(
        default_factory=list, description="Scripture references from various agents"
    )
    additional_resources: Optional[Dict[str, Any]] = Field(
        default_factory=dict, description="Additional resources and links"
    )

    # Response metadata
    total_execution_time: Optional[float] = Field(
        None, description="Total time for request processing"
    )
    cached_responses: int = Field(0, description="Number of cached responses used")

    # Follow-up suggestions
    suggested_follow_ups: Optional[List[str]] = Field(
        default_factory=list, description="Suggested follow-up questions"
    )


class OrchestratorAgent(BaseAgent):
    """
    Central coordinator agent that manages and orchestrates specialized agents.

    This agent serves as the main entry point for the AI system, intelligently
    routing requests to appropriate specialized agents and aggregating their responses.
    """

    def __init__(self, config: Dict[str, Any] = None):
        """Initialize the OrchestratorAgent"""

        # Set default configuration
        config = config or {}
        if "use_caching" not in config:
            config["use_caching"] = True
        if "cache_ttl" not in config:
            config["cache_ttl"] = 3600  # 1 hour for orchestrator responses

        super().__init__(name="orchestrator", config=config)

        # Initialize Redis components
        self.orchestrator_cache = CacheManager(
            namespace="orchestrator", default_ttl=3600
        )
        self.route_cache = CacheManager(
            namespace="orchestrator_routes", default_ttl=86400  # 1 day
        )

        # Rate limiter for orchestrator requests
        self.orchestrator_rate_limiter = RateLimiter(
            namespace="orchestrator", max_calls=100, period=60
        )

        # Registry of available agents and their capabilities
        self.agent_registry: Dict[str, AgentCapability] = {}
        self.initialized_agents: Dict[str, Any] = {}

        # Request classification patterns
        self.classification_patterns = self._build_classification_patterns()

        # Agent dependencies and coordination rules
        self.agent_dependencies = self._build_agent_dependencies()

        # Register available agents
        self._register_agents()

        logger.info("OrchestratorAgent initialized successfully")

    def _build_classification_patterns(self) -> Dict[RequestType, Dict[str, Any]]:
        """Build patterns for request classification"""
        return {
            RequestType.SCRIPTURE_SEARCH: {
                "keywords": [
                    "search",
                    "find",
                    "verse",
                    "verses",
                    "bible",
                    "scripture",
                    "book",
                    "chapter",
                    "passage",
                    "quote",
                    "reference",
                    "what does the bible say",
                    "biblical",
                    "biblical verse",
                ],
                "patterns": [
                    r"\b\d+:\d+",
                    r"[A-Za-z]+\s+\d+",
                    r"bible.*say",
                    r"scripture.*about",
                    r"verse.*about",
                    r"passage.*about",
                ],
                "priority": 1,
            },
            RequestType.DEVOTIONAL_CREATION: {
                "keywords": [
                    "devotional",
                    "daily devotional",
                    "meditation",
                    "reflection",
                    "spiritual guidance",
                    "daily reading",
                    "spiritual insight",
                    "devotional thought",
                    "morning devotional",
                ],
                "patterns": [
                    r"daily.*devotional",
                    r"devotional.*today",
                    r"spiritual.*guidance",
                    r"morning.*reading",
                    r"evening.*devotional",
                ],
                "priority": 2,
            },
            RequestType.COMMENTARY: {
                "keywords": [
                    "explain",
                    "meaning",
                    "interpretation",
                    "commentary",
                    "understand",
                    "what does this mean",
                    "context",
                    "explanation",
                    "analyze",
                    "breakdown",
                    "insight",
                ],
                "patterns": [
                    r"explain.*verse",
                    r"what.*mean",
                    r"meaning.*of",
                    r"commentary.*on",
                    r"understand.*passage",
                    r"context.*of",
                ],
                "priority": 1,
            },
            RequestType.PRAYER_GENERATION: {
                "keywords": [
                    "prayer",
                    "pray",
                    "intercession",
                    "petition",
                    "gratitude",
                    "thanksgiving",
                    "blessing",
                    "help me pray",
                    "prayer for",
                    "pray about",
                    "guidance prayer",
                ],
                "patterns": [
                    r"pray.*for",
                    r"prayer.*about",
                    r"help.*pray",
                    r"lead.*prayer",
                    r"prayer.*guidance",
                ],
                "priority": 2,
            },
            RequestType.STUDY_GUIDE: {
                "keywords": [
                    "study",
                    "study guide",
                    "bible study",
                    "lesson",
                    "curriculum",
                    "small group",
                    "discussion",
                    "questions",
                    "workbook",
                    "course",
                ],
                "patterns": [
                    r"study.*guide",
                    r"bible.*study",
                    r"small.*group",
                    r"discussion.*questions",
                    r"study.*plan",
                ],
                "priority": 2,
            },
            RequestType.USER_PROFILE: {
                "keywords": [
                    "profile",
                    "preferences",
                    "settings",
                    "history",
                    "my reading",
                    "my preferences",
                    "update profile",
                    "personal settings",
                ],
                "patterns": [
                    r"my.*profile",
                    r"my.*preferences",
                    r"update.*profile",
                    r"reading.*history",
                    r"personal.*settings",
                ],
                "priority": 3,
            },
            RequestType.WEB_SEARCH: {
                "keywords": [
                    "current",
                    "news",
                    "recent",
                    "latest",
                    "today",
                    "happening",
                    "modern",
                    "contemporary",
                    "current events",
                    "what's happening",
                ],
                "patterns": [
                    r"current.*events",
                    r"what.*happening",
                    r"recent.*news",
                    r"latest.*information",
                    r"today.*news",
                ],
                "priority": 2,
            },
            RequestType.CONVERSATION: {
                "keywords": [
                    "hello",
                    "hi",
                    "how are you",
                    "thank you",
                    "thanks",
                    "good morning",
                    "good evening",
                    "help",
                    "can you help",
                ],
                "patterns": [
                    r"^(hello|hi|hey)",
                    r"how.*are.*you",
                    r"thank.*you",
                    r"good.*(morning|evening|afternoon)",
                    r"can.*you.*help",
                ],
                "priority": 0,
            },
        }

    def _build_agent_dependencies(self) -> Dict[str, Dict[str, Any]]:
        """Build agent dependency and coordination rules"""
        return {
            "devotional_creation": {
                "depends_on": ["scripture_search", "user_profile"],
                "optional_agents": ["commentary"],
                "coordination_type": "sequential",
            },
            "study_guide": {
                "depends_on": ["scripture_search"],
                "optional_agents": ["commentary", "user_profile"],
                "coordination_type": "sequential",
            },
            "prayer_generation": {
                "depends_on": [],
                "optional_agents": ["scripture_search", "user_profile"],
                "coordination_type": "parallel",
            },
            "commentary": {
                "depends_on": ["scripture_search"],
                "optional_agents": ["user_profile"],
                "coordination_type": "sequential",
            },
        }

    def _register_agents(self):
        """Register all available agents with their capabilities"""

        # Scripture Search Agent
        self.agent_registry["scripture_search"] = AgentCapability(
            name="scripture_search",
            description="Search the Bible for relevant verses and passages",
            keywords=["bible", "verse", "scripture", "search", "find", "passage"],
            required_params=["query"],
            optional_params=["translation", "book", "chapter", "limit"],
            agent_class="scriptureSearchAgent.scripture_agent.ScriptureSearchAgent",
            priority=1,
        )

        # Devotional Creator Agent
        self.agent_registry["devotional_creator"] = AgentCapability(
            name="devotional_creator",
            description="Generate personalized daily devotionals",
            keywords=["devotional", "daily", "meditation", "reflection", "spiritual"],
            required_params=[],
            optional_params=["theme", "length", "user_id", "preferred_translation"],
            agent_class="devotionalCreatorAgent.devotional_creator_agent.DevotionalCreatorAgent",
            priority=2,
        )

        # Personalized Devotional Agent
        self.agent_registry["personalized_devotional"] = AgentCapability(
            name="personalized_devotional",
            description="Creates personalized daily devotionals based on user preferences",
            keywords=["personalized", "daily", "devotional", "custom", "tailored"],
            required_params=["user_id"],
            agent_class="personalizedDevotionalAgent.personalized_devotional_agent.PersonalizedDevotionalAgent",
            priority=3,
        )

        # Commentary Agent
        self.agent_registry["commentary"] = AgentCapability(
            name="commentary",
            description="Provide explanations and insights for Bible verses",
            keywords=["explain", "meaning", "commentary", "interpretation", "context"],
            required_params=["verse_reference"],
            optional_params=["commentary_type", "user_preferences"],
            agent_class="commentaryAgent.commentary_agent.CommentaryAgent",
            priority=1,
        )

        # Prayer Assistant Agent
        self.agent_registry["prayer_assistant"] = AgentCapability(
            name="prayer_assistant",
            description="Generate prayers based on user requests",
            keywords=["prayer", "pray", "intercession", "petition", "gratitude"],
            required_params=["type", "topics"],
            optional_params=["context", "preferences", "user_id"],
            agent_class="prayerAssistantAgent.prayer_assistant_agent.PrayerAssistantAgent",
            priority=2,
        )

        # Study Guide Agent
        self.agent_registry["study_guide"] = AgentCapability(
            name="study_guide",
            description="Create Bible study materials and guides",
            keywords=["study", "guide", "lesson", "curriculum", "small group"],
            required_params=["topic"],
            optional_params=["audience_level", "session_count", "user_id"],
            agent_class="studyGuideAgent.study_guide_agent.StudyGuideAgent",
            priority=2,
        )

        # User Profile Agent
        self.agent_registry["user_profile"] = AgentCapability(
            name="user_profile",
            description="Manage user preferences and reading history",
            keywords=["profile", "preferences", "settings", "history", "personal"],
            required_params=["operation", "user_id"],
            optional_params=["preferences", "reading_entry"],
            agent_class="userProfileAgent.user_profile_agent.UserProfileAgent",
            priority=3,
        )

        # Web Search Agent
        self.agent_registry["web_search"] = AgentCapability(
            name="web_search",
            description="Search the web for current Christian-aligned information",
            keywords=["current", "news", "recent", "latest", "modern", "web"],
            required_params=["query"],
            optional_params=["num_results", "safe_search"],
            agent_class="webSearchAgent.web_search_agent.WebSearchAgent",
            priority=2,
        )

        # Chatbot Agent
        self.agent_registry["chatbot"] = AgentCapability(
            name="chatbot",
            description="Handle conversational requests and provide natural language interface",
            keywords=["hello", "hi", "help", "thank", "conversation", "chat", "talk"],
            required_params=["message"],
            optional_params=["conversation_history", "user_preferences"],
            agent_class="chatbotAgent.chatbot_agent.ChatbotAgent",
            priority=1,
        )

        logger.info(f"Registered {len(self.agent_registry)} agents")

    async def process(self, request: OrchestratorRequest) -> OrchestratorResponse:
        """
        Process an orchestrator request by routing to appropriate agents.

        Args:
            request: The orchestrator request

        Returns:
            Aggregated response from the orchestrator
        """
        start_time = datetime.now()

        try:
            # Step 1: Classify the request
            request_type, confidence = await self._classify_request(request)

            # Step 2: Determine which agents to use
            agents_to_use = await self._determine_agents(request, request_type)

            # Step 3: Execute agents
            agent_executions = await self._execute_agents(request, agents_to_use)

            # Step 4: Aggregate responses
            final_response = await self._aggregate_responses(
                request, agent_executions, request_type, confidence
            )

            # Step 5: Calculate execution time
            end_time = datetime.now()
            final_response.total_execution_time = (
                end_time - start_time
            ).total_seconds()

            # Step 6: Generate follow-up suggestions
            final_response.suggested_follow_ups = await self._generate_follow_ups(
                request, final_response
            )

            return final_response

        except Exception as e:
            logger.error(f"Error in orchestrator processing: {str(e)}")
            return OrchestratorResponse(
                success=False,
                error=f"Failed to process request: {str(e)}",
                response="I apologize, but I encountered an error while processing your request. Please try again or rephrase your question.",
                detected_request_type=request.request_type,
                total_execution_time=(datetime.now() - start_time).total_seconds(),
            )

    async def _classify_request(
        self, request: OrchestratorRequest
    ) -> tuple[RequestType, float]:
        """
        Classify the request to determine its type and confidence level.

        Args:
            request: The orchestrator request

        Returns:
            Tuple of (request_type, confidence_score)
        """
        # If request type is explicitly provided, use it
        if request.request_type:
            return request.request_type, 1.0

        query_lower = request.query.lower()
        scores = {}

        # Calculate scores for each request type
        for req_type, patterns in self.classification_patterns.items():
            score = 0.0

            # Keyword matching
            keyword_matches = sum(
                1 for keyword in patterns["keywords"] if keyword.lower() in query_lower
            )
            score += keyword_matches * 0.3

            # Pattern matching (regex)
            pattern_matches = sum(
                1
                for pattern in patterns.get("patterns", [])
                if re.search(pattern, query_lower)
            )
            score += pattern_matches * 0.5

            # Priority weighting
            score *= patterns["priority"] + 1

            scores[req_type] = score

        # Find the best match
        if not scores or max(scores.values()) == 0:
            # Default to conversation type for unclear requests
            return RequestType.CONVERSATION, 0.5

        best_type = max(scores, key=scores.get)
        max_score = scores[best_type]

        # Calculate confidence (normalize to 0-1 range)
        confidence = min(max_score / 3.0, 1.0)  # 3.0 is a scaling factor

        logger.info(
            f"Classified request as {best_type} with confidence {confidence:.2f}"
        )
        return best_type, confidence

    async def _determine_agents(
        self, request: OrchestratorRequest, request_type: RequestType
    ) -> List[str]:
        """
        Determine which agents should be used for the request.

        Args:
            request: The orchestrator request
            request_type: The classified request type

        Returns:
            List of agent names to execute
        """
        agents_to_use = []

        # Handle preferred agents if specified
        if request.preferred_agents:
            agents_to_use = [
                agent
                for agent in request.preferred_agents
                if agent in self.agent_registry
            ]
        else:
            # Determine agents based on request type
            if request_type == RequestType.SCRIPTURE_SEARCH:
                agents_to_use = ["scripture_search"]

            elif request_type == RequestType.DEVOTIONAL_CREATION:
                agents_to_use = ["devotional_creator"]
                if request.user_id:
                    agents_to_use.insert(0, "user_profile")

            elif request_type == RequestType.PERSONALIZED_DEVOTIONAL_CREATION:
                agents_to_use = ["personalized_devotional"]
                if request.user_id:
                    agents_to_use.insert(0, "user_profile")

            elif request_type == RequestType.COMMENTARY:
                agents_to_use = ["commentary"]
                # Check if we need to search for scripture first
                if not self._contains_scripture_reference(request.query):
                    agents_to_use.insert(0, "scripture_search")

            elif request_type == RequestType.PRAYER_GENERATION:
                agents_to_use = ["prayer_assistant"]
                if request.user_id:
                    agents_to_use.insert(0, "user_profile")

            elif request_type == RequestType.STUDY_GUIDE:
                agents_to_use = ["study_guide"]
                if request.user_id:
                    agents_to_use.insert(0, "user_profile")

            elif request_type == RequestType.USER_PROFILE:
                agents_to_use = ["user_profile"]

            elif request_type == RequestType.WEB_SEARCH:
                agents_to_use = ["web_search"]

            elif request_type == RequestType.CONVERSATION:
                # For conversational requests, use ChatbotAgent
                agents_to_use = ["chatbot"]

            elif request_type == RequestType.MULTI_AGENT:
                # Determine agents based on query analysis
                agents_to_use = await self._analyze_multi_agent_needs(request)

        # Apply multi-agent coordination rules if enabled
        if request.enable_multi_agent and len(agents_to_use) == 1:
            primary_agent = agents_to_use[0]
            additional_agents = await self._get_complementary_agents(
                primary_agent, request
            )
            agents_to_use.extend(additional_agents)

        logger.info(f"Determined agents to use: {agents_to_use}")
        return agents_to_use

    def _contains_scripture_reference(self, query: str) -> bool:
        """Check if the query contains a scripture reference"""
        import re

        # Simple pattern matching for scripture references
        patterns = [
            r"\b[1-3]?\s*[A-Za-z]+\s+\d+:\d+",  # Book Chapter:Verse
            r"\b[A-Za-z]+\s+\d+",  # Book Chapter
            r"\b\d+:\d+\b",  # Chapter:Verse
        ]

        for pattern in patterns:
            if re.search(pattern, query):
                return True
        return False

    async def _analyze_multi_agent_needs(
        self, request: OrchestratorRequest
    ) -> List[str]:
        """Analyze request for multi-agent coordination needs"""
        agents = []
        query_lower = request.query.lower()

        # Check for each agent type's keywords
        for agent_name, capability in self.agent_registry.items():
            if any(keyword in query_lower for keyword in capability.keywords):
                agents.append(agent_name)

        return agents

    async def _get_complementary_agents(
        self, primary_agent: str, request: OrchestratorRequest
    ) -> List[str]:
        """Get agents that complement the primary agent"""
        complementary = []

        # Add user profile agent for personalization if user_id exists
        if request.user_id and primary_agent != "user_profile":
            complementary.append("user_profile")

        # Add scripture search for content that might benefit from verses
        if primary_agent in ["prayer_assistant", "devotional_creator", "study_guide"]:
            if "scripture_search" not in complementary:
                complementary.append("scripture_search")

        return complementary

    async def _execute_agents(
        self, request: OrchestratorRequest, agents_to_use: List[str]
    ) -> List[AgentExecution]:
        """
        Execute the determined agents.

        Args:
            request: The orchestrator request
            agents_to_use: List of agent names to execute

        Returns:
            List of agent execution results
        """
        executions = []
        user_profile_data = None

        for agent_name in agents_to_use:
            execution = AgentExecution(
                agent_name=agent_name, request={}, timestamp=datetime.now()
            )

            start_time = datetime.now()

            try:
                # Get or initialize the agent
                agent = await self._get_agent(agent_name)

                # Create the appropriate request for this agent
                agent_request = await self._create_agent_request(
                    agent_name, request, user_profile_data
                )

                execution.request = (
                    agent_request.dict()
                    if hasattr(agent_request, "dict")
                    else str(agent_request)
                )

                # Execute the agent
                logger.info(f"Executing agent: {agent_name}")
                response = await agent.execute(agent_request)

                execution.response = (
                    response.dict() if hasattr(response, "dict") else str(response)
                )
                execution.success = (
                    response.success if hasattr(response, "success") else True
                )

                # Store user profile data for subsequent agents
                if agent_name == "user_profile" and response.success:
                    user_profile_data = response

                logger.info(f"Agent {agent_name} executed successfully")

            except Exception as e:
                execution.error = str(e)
                execution.success = False
                logger.error(f"Error executing agent {agent_name}: {str(e)}")

            # Calculate execution time
            end_time = datetime.now()
            execution.execution_time = (end_time - start_time).total_seconds()

            executions.append(execution)

        return executions

    async def _get_agent(self, agent_name: str):
        """Get or initialize an agent instance"""

        if agent_name in self.initialized_agents:
            return self.initialized_agents[agent_name]

        if agent_name not in self.agent_registry:
            raise ValueError(f"Unknown agent: {agent_name}")

        capability = self.agent_registry[agent_name]

        # Dynamically import and initialize the agent
        module_path, class_name = capability.agent_class.rsplit(".", 1)
        module = __import__(module_path, fromlist=[class_name])
        agent_class = getattr(module, class_name)

        # Initialize the agent
        agent_instance = agent_class()

        # Store for reuse
        self.initialized_agents[agent_name] = agent_instance

        return agent_instance

    async def _create_agent_request(
        self,
        agent_name: str,
        orchestrator_request: OrchestratorRequest,
        user_profile_data: Any = None,
    ):
        """Create an appropriate request object for the specific agent"""

        if agent_name == "scripture_search":
            from scriptureSearchAgent.scripture_agent import ScriptureSearchRequest

            return ScriptureSearchRequest(
                query=orchestrator_request.query,
                user_id=orchestrator_request.user_id,
                user_preferences=orchestrator_request.user_preferences,
            )

        elif agent_name == "devotional_creator":
            from devotionalCreatorAgent.devotional_creator_agent import (
                DevotionalRequest,
            )

            return DevotionalRequest(
                user_id=orchestrator_request.user_id,
                user_preferences=orchestrator_request.user_preferences,
                theme=self._extract_theme_from_query(orchestrator_request.query),
            )

        elif agent_name == "personalized_devotional":
            from personalizedDevotionalAgent.personalized_devotional_agent import (
                PersonalizedDevotionalAgent,
            )
            from personalizedDevotionalAgent.schemas import (
                PersonalizedDevotionalRequest,
            )

            return PersonalizedDevotionalRequest(
                user_id=orchestrator_request.user_id,
                user_preferences=orchestrator_request.user_preferences,
                theme=self._extract_theme_from_query(orchestrator_request.query),
                length=orchestrator_request.length or "long",
            )
        elif agent_name == "commentary":
            from commentaryAgent.commentary_agent import CommentaryRequest

            verse_ref = self._extract_verse_reference(orchestrator_request.query)
            # Pass verse_text from the orchestrator request if available
            verse_text = getattr(orchestrator_request, "verse_text", None)

            return CommentaryRequest(
                verse_reference=verse_ref,
                verse_text=verse_text,  # Pass the verse text if available
                user_preferences=orchestrator_request.user_preferences,
                additional_context=orchestrator_request.additional_context,
            )

        elif agent_name == "prayer_assistant":
            from prayerAssistantAgent.prayer_assistant_agent import PrayerRequest

            prayer_type, topics = self._extract_prayer_details(
                orchestrator_request.query
            )
            return PrayerRequest(
                type=prayer_type,
                topics=topics,
                context=orchestrator_request.query,
                user_id=orchestrator_request.user_id,
            )

        elif agent_name == "study_guide":
            from studyGuideAgent.study_guide_agent import StudyGuideRequest

            return StudyGuideRequest(
                topic=self._extract_study_topic(orchestrator_request.query),
                user_id=orchestrator_request.user_id,
            )

        elif agent_name == "user_profile":
            from userProfileAgent.user_profile_agent import (
                UserProfileRequest,
                ProfileOperationType,
            )

            operation = self._determine_profile_operation(orchestrator_request.query)
            return UserProfileRequest(
                operation=operation, user_id=orchestrator_request.user_id
            )

        elif agent_name == "web_search":
            from webSearchAgent.web_search_agent import WebSearchRequest

            return WebSearchRequest(
                query=orchestrator_request.query, user_id=orchestrator_request.user_id
            )

        elif agent_name == "chatbot":
            from chatbotAgent.chatbot_agent import ChatbotRequest, Message

            # Convert conversation history to ChatbotAgent Message format
            conversation_history = []
            for msg in orchestrator_request.conversation_history:
                if isinstance(msg, dict):
                    conversation_history.append(
                        Message(
                            role=msg.get("role", "user"),
                            content=msg.get("content", ""),
                            tool_calls=msg.get("tool_calls"),
                            tool_call_id=msg.get("tool_call_id"),
                            name=msg.get("name"),
                        )
                    )

            return ChatbotRequest(
                message=orchestrator_request.query,
                conversation_history=conversation_history,
                user_id=orchestrator_request.user_id,
                user_preferences=orchestrator_request.user_preferences,
            )

        else:
            # Generic request for unknown agents
            return AgentRequest(
                user_id=orchestrator_request.user_id,
                request_id=orchestrator_request.request_id,
            )

    def _extract_theme_from_query(self, query: str) -> Optional[str]:
        """Extract devotional theme from query"""
        themes = {
            "peace": ["peace", "calm", "rest", "tranquil"],
            "faith": ["faith", "trust", "believe", "confidence"],
            "love": ["love", "compassion", "care", "affection"],
            "hope": ["hope", "future", "promise", "expectation"],
            "strength": ["strength", "power", "courage", "endurance"],
            "forgiveness": ["forgive", "mercy", "grace", "pardon"],
            "wisdom": ["wisdom", "understanding", "knowledge", "insight"],
            "gratitude": ["thankful", "grateful", "praise", "blessing"],
        }

        query_lower = query.lower()
        for theme, keywords in themes.items():
            if any(keyword in query_lower for keyword in keywords):
                return theme

        return None

    def _extract_verse_reference(self, query: str) -> str:
        """Extract verse reference from query"""
        import re

        # Look for patterns like "John 3:16", "1 Corinthians 13:4-7", etc.
        patterns = [
            r"\b[1-3]?\s*[A-Za-z]+\s+\d+:\d+(?:-\d+)?",
            r"\b[A-Za-z]+\s+\d+(?:-\d+)?",
        ]

        for pattern in patterns:
            match = re.search(pattern, query)
            if match:
                return match.group()

        # If no specific reference found, return the query for search
        return query

    def _extract_prayer_details(self, query: str) -> tuple[str, List[str]]:
        """Extract prayer type and topics from query"""
        query_lower = query.lower()

        # Determine prayer type
        prayer_type = "general"
        if any(word in query_lower for word in ["thank", "grateful", "praise"]):
            prayer_type = "gratitude"
        elif any(word in query_lower for word in ["help", "guidance", "direction"]):
            prayer_type = "guidance"
        elif any(
            word in query_lower for word in ["heal", "sick", "health", "recovery"]
        ):
            prayer_type = "healing"
        elif any(word in query_lower for word in ["forgive", "sorry", "confess"]):
            prayer_type = "confession"
        elif any(
            word in query_lower for word in ["intercession", "others", "pray for"]
        ):
            prayer_type = "intercession"

        # Extract topics (simple keyword extraction)
        topics = []
        topic_keywords = {
            "family": ["family", "children", "parents", "spouse", "marriage"],
            "health": ["health", "healing", "sickness", "recovery", "medical"],
            "work": ["work", "job", "career", "employment", "workplace"],
            "finances": ["money", "financial", "provision", "income", "debt"],
            "relationships": ["relationship", "friendship", "community", "conflict"],
            "spiritual": ["spiritual", "faith", "growth", "walk", "devotion"],
        }

        for topic, keywords in topic_keywords.items():
            if any(keyword in query_lower for keyword in keywords):
                topics.append(topic)

        if not topics:
            topics = ["general"]

        return prayer_type, topics

    def _extract_study_topic(self, query: str) -> str:
        """Extract study topic from query"""
        # Simple topic extraction - could be enhanced with NLP
        query_words = query.lower().split()

        # Remove common words
        stop_words = {
            "study",
            "guide",
            "bible",
            "create",
            "make",
            "about",
            "on",
            "the",
            "a",
            "an",
        }
        topic_words = [word for word in query_words if word not in stop_words]

        if topic_words:
            return " ".join(topic_words[:3])  # Take first 3 meaningful words

        return "general study"

    def _determine_profile_operation(self, query: str) -> str:
        """Determine what profile operation is needed"""
        from userProfileAgent.user_profile_agent import ProfileOperationType

        query_lower = query.lower()

        if any(word in query_lower for word in ["update", "change", "set", "modify"]):
            return ProfileOperationType.UPDATE_PREFERENCES
        elif any(word in query_lower for word in ["history", "reading", "past"]):
            return ProfileOperationType.GET_READING_HISTORY
        elif any(word in query_lower for word in ["recommend", "suggest", "advice"]):
            return ProfileOperationType.GET_RECOMMENDATIONS
        elif any(word in query_lower for word in ["stats", "statistics", "progress"]):
            return ProfileOperationType.GET_STATS
        else:
            return ProfileOperationType.GET_PROFILE

    async def _aggregate_responses(
        self,
        request: OrchestratorRequest,
        executions: List[AgentExecution],
        request_type: RequestType,
        confidence: float,
    ) -> OrchestratorResponse:
        """
        Aggregate responses from multiple agents into a coherent final response.

        Args:
            request: The original orchestrator request
            executions: List of agent execution results
            request_type: The detected request type
            confidence: Confidence score for request classification

        Returns:
            The aggregated orchestrator response
        """
        response = OrchestratorResponse(
            success=True,
            detected_request_type=request_type,
            confidence_score=confidence,
            agents_used=[exec.agent_name for exec in executions if exec.success],
            agent_executions=executions,
            response="",  # Will be built below
        )

        # Count successful executions
        successful_executions = [exec for exec in executions if exec.success]

        if not successful_executions:
            response.success = False
            response.error = "No agents executed successfully"
            response.response = "I apologize, but I was unable to process your request at this time. Please try again later."
            return response

        # Build response based on request type and successful executions
        response_parts = []
        scripture_refs = []
        additional_resources = {}

        for execution in successful_executions:
            agent_name = execution.agent_name
            agent_response = execution.response

            if agent_name == "scripture_search" and agent_response:
                verses = agent_response.get("verses", [])
                if verses:
                    response_parts.append(f"I found {len(verses)} relevant verses:")
                    for verse in verses[:3]:  # Show top 3 verses
                        ref = verse.get("reference", "")
                        text = verse.get("text", "")
                        response_parts.append(f'\n**{ref}**: "{text}"')
                        if ref:
                            scripture_refs.append(ref)

            elif agent_name == "devotional_creator" and agent_response:
                if agent_response.get("success"):
                    title = agent_response.get("title", "Daily Devotional")
                    reflection = agent_response.get("reflection", "")
                    prayer = agent_response.get("prayer", "")
                    refs = agent_response.get("scripture_references", [])

                    response_parts.append(f"\n## {title}\n")
                    if reflection:
                        response_parts.append(reflection)
                    if prayer:
                        response_parts.append(f"\n**Prayer**: {prayer}")
                    scripture_refs.extend(refs)

            elif agent_name == "commentary" and agent_response:
                if agent_response.get("success"):
                    commentary = agent_response.get("commentary_summary", "")
                    historical = agent_response.get("historical_context", "")
                    theological = agent_response.get("theological_significance", "")

                    response_parts.append("\n## Commentary\n")
                    if commentary:
                        response_parts.append(commentary)
                    if historical:
                        response_parts.append(f"\n**Historical Context**: {historical}")
                    if theological:
                        response_parts.append(
                            f"\n**Theological Significance**: {theological}"
                        )

            elif agent_name == "personalized_devotional" and agent_response:
                if agent_response.get("success"):
                    title = agent_response.get("title", "Personalized Daily Devotional")
                    reflection = agent_response.get("reflection", "")
                    prayer = agent_response.get("prayer", "")
                    refs = agent_response.get("scripture_references", [])

                    response_parts.append(f"n## {title}n")
                    if reflection:
                        response_parts.append(reflection)
                    if prayer:
                        response_parts.append(f"n**Prayer:** {prayer}n")
                    if refs:
                        response_parts.append("n**Scripture References:**")
                        for ref in refs:
                            response_parts.append(f"- {ref}")
                    response_parts.append("---")
                else:
                    logger.error(
                        f"Failed to create personalized devotional: {agent_response.get('error', 'Unknown error')}"
                    )
                    error_parts.append(
                        "I encountered an issue creating your personalized devotional."
                    )

            elif agent_name == "prayer_assistant" and agent_response:
                if agent_response.get("success"):
                    prayer_text = agent_response.get("prayer_text", "")
                    title = agent_response.get("title", "Prayer")
                    refs = agent_response.get("scripture_references", [])

                    response_parts.append(f"\n## {title}\n")
                    if prayer_text:
                        response_parts.append(prayer_text)
                    scripture_refs.extend(refs)

            elif agent_name == "study_guide" and agent_response:
                if agent_response.get("success"):
                    guide_content = agent_response.get("content", "")
                    title = agent_response.get("title", "Study Guide")

                    response_parts.append(f"\n## {title}\n")
                    if guide_content:
                        response_parts.append(guide_content)

            elif agent_name == "web_search" and agent_response:
                if agent_response.get("success"):
                    results = agent_response.get("results", [])
                    if results:
                        response_parts.append("\n## Current Information\n")
                        for result in results[:2]:  # Show top 2 results
                            title = result.get("title", "")
                            snippet = result.get("snippet", "")
                            if title and snippet:
                                response_parts.append(f"**{title}**: {snippet}\n")

            elif agent_name == "chatbot" and agent_response:
                if agent_response.get("success"):
                    # ChatbotAgent provides a complete conversational response
                    chatbot_message = agent_response.get("message", "")
                    if chatbot_message:
                        response_parts.append(chatbot_message)

                    # Extract any additional context from chatbot response
                    context = agent_response.get("context", {})
                    if context:
                        additional_resources.update(context)

                    # Extract tools used by the chatbot
                    tools_used = agent_response.get("tools_used", [])
                    if tools_used:
                        # Log which tools the chatbot used internally
                        tool_names = [tool.get("tool", "") for tool in tools_used]
                        logger.info(f"ChatbotAgent used tools: {', '.join(tool_names)}")

        # Construct final response
        if not response_parts:
            # Fallback response if no agents produced content
            response.response = "I apologize, but I was unable to generate a response to your request. Please try rephrasing your question or ask for something specific like Bible verses, prayers, or spiritual guidance."
        else:
            response.response = "".join(response_parts)

        # Set additional data
        response.scripture_references = list(set(scripture_refs))  # Remove duplicates
        response.additional_resources = additional_resources

        return response

    async def _generate_follow_ups(
        self, request: OrchestratorRequest, response: OrchestratorResponse
    ) -> List[str]:
        """Generate suggested follow-up questions based on the request and response"""
        follow_ups = []

        request_type = response.detected_request_type

        if request_type == RequestType.SCRIPTURE_SEARCH:
            follow_ups = [
                "Would you like commentary on any of these verses?",
                "Can I create a devotional based on these passages?",
                "Would you like to see more verses on this topic?",
            ]

        elif request_type == RequestType.DEVOTIONAL_CREATION:
            follow_ups = [
                "Would you like a prayer related to this devotional theme?",
                "Can I find more verses on this topic?",
                "Would you like a study guide for deeper exploration?",
            ]

        elif request_type == RequestType.PERSONALIZED_DEVOTIONAL_CREATION:
            follow_ups = [
                "Would you like to regenerate this personalized devotional?",
                "Can I create a prayer based on this devotional theme?",
                "Would you like more verses on this topic?",
            ]

        elif request_type == RequestType.PRAYER_GENERATION:
            follow_ups = [
                "Would you like some Bible verses that relate to this prayer?",
                "Can I create a devotional on this theme?",
                "Would you like guidance on this topic from Scripture?",
            ]

        elif request_type == RequestType.COMMENTARY:
            follow_ups = [
                "Would you like to see related verses?",
                "Can I create a study guide on this passage?",
                "Would you like a prayer based on this verse?",
            ]

        elif request_type == RequestType.STUDY_GUIDE:
            follow_ups = [
                "Would you like additional verses for this study?",
                "Can I create discussion questions for your group?",
                "Would you like a devotional on this topic?",
            ]

        # Add generic follow-ups based on available scripture references
        if response.scripture_references:
            follow_ups.append(
                "Would you like detailed commentary on any of these verses?"
            )

        return follow_ups[:3]  # Limit to 3 suggestions

    async def validate_request(self, request: AgentRequest) -> bool:
        """Validate the orchestrator request"""
        if not isinstance(request, OrchestratorRequest):
            return False

        if not request.query or not request.query.strip():
            return False

        return True

    async def preprocess(self, request: OrchestratorRequest) -> OrchestratorRequest:
        """Preprocess the orchestrator request"""

        # Apply rate limiting
        user_id = request.user_id or "anonymous"
        if not self.orchestrator_rate_limiter.check_rate_limit(user_id):
            raise ValueError("Rate limit exceeded. Please try again later.")

        # Clean and normalize the query
        request.query = request.query.strip()

        # Generate request ID if not provided
        if not request.request_id:
            request.request_id = f"orchestrator_{uuid.uuid4().hex[:8]}"

        return request

    async def postprocess(self, response: OrchestratorResponse) -> OrchestratorResponse:
        """Postprocess the orchestrator response"""

        # Ensure response has required fields
        if not response.response:
            response.response = "I was unable to generate a complete response. Please try rephrasing your request."

        # Limit scripture references to avoid overwhelming the user
        if response.scripture_references and len(response.scripture_references) > 10:
            response.scripture_references = response.scripture_references[:10]

        # Calculate cached responses count
        response.cached_responses = sum(
            1
            for exec in response.agent_executions
            if exec.execution_time and exec.execution_time < 0.1
        )

        return response

    async def cleanup(self):
        """Clean up resources used by the orchestrator and its agents"""
        for agent in self.initialized_agents.values():
            if hasattr(agent, "cleanup"):
                try:
                    await agent.cleanup()
                except Exception as e:
                    logger.warning(f"Error cleaning up agent: {e}")

        self.initialized_agents.clear()
        logger.info("OrchestratorAgent cleanup completed")

    async def process_request(
        self, request_data: Union[Dict[str, Any], OrchestratorRequest]
    ) -> Dict[str, Any]:
        """
        Process a request from the API layer.

        This method serves as the main entry point for API requests, handling both
        dictionary-based requests and OrchestratorRequest objects.

        Args:
            request_data: Either a dictionary with request data or an OrchestratorRequest object

        Returns:
            Dictionary containing the response data for API consumption
        """
        try:
            # Convert dictionary request to OrchestratorRequest if needed
            if isinstance(request_data, dict):
                orchestrator_request = self._convert_api_request(request_data)
            else:
                orchestrator_request = request_data

            # Process the request through the orchestrator
            response = await self.process(orchestrator_request)

            # Convert response to API format
            api_response = self._convert_to_api_response(response, request_data)

            return api_response

        except Exception as e:
            logger.error(f"Error in process_request: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "response": "I apologize, but I encountered an error while processing your request. Please try again.",
                "timestamp": time.time(),
            }

    def _convert_api_request(self, request_data: Dict[str, Any]) -> OrchestratorRequest:
        """
        Convert API request dictionary to OrchestratorRequest object.

        Args:
            request_data: Dictionary containing request data from API

        Returns:
            OrchestratorRequest object
        """
        try:
            # Extract the main query/message
            query = request_data.get("message", request_data.get("query", ""))

            # Determine request type if specified
            request_type = None
            if "type" in request_data:
                try:
                    request_type = RequestType(request_data["type"])
                except ValueError:
                    logger.warning(f"Unknown request type: {request_data['type']}")

            # Build the orchestrator request
            orchestrator_request = OrchestratorRequest(
                query=query,
                request_type=request_type,
                user_id=request_data.get("user_id"),
                user_preferences=request_data.get("user_preferences", {}),
                conversation_history=request_data.get("conversation_history", []),
                preferred_agents=request_data.get("preferred_agents", []),
                format_preference=request_data.get("format_preference", "standard"),
                enable_multi_agent=request_data.get("enable_multi_agent", True),
                additional_context=request_data.get(
                    "context", request_data.get("additional_context", {})
                ),
            )

            # If the API provided raw verse_content (e.g., combined verse texts),
            # make sure it's available to agents via additional_context
            try:
                verse_content = request_data.get("verse_content")
                if verse_content:
                    if not orchestrator_request.additional_context:
                        orchestrator_request.additional_context = {}
                    orchestrator_request.additional_context["verse_content"] = (
                        verse_content
                    )
            except Exception:
                logger.debug(
                    "Failed to attach verse_content to orchestrator_request.additional_context"
                )

            return orchestrator_request

        except Exception as e:
            logger.error(f"Error converting API request: {str(e)}")
            # Return a minimal valid request
            return OrchestratorRequest(
                query=request_data.get("message", request_data.get("query", "Hello")),
                user_id=request_data.get("user_id"),
            )

    def _convert_to_api_response(
        self, response: OrchestratorResponse, original_request: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Convert OrchestratorResponse to API-compatible dictionary format.

        Args:
            response: OrchestratorResponse from the orchestrator
            original_request: Original API request for context

        Returns:
            Dictionary formatted for API consumption
        """
        try:
            # Base response structure
            api_response = {
                "success": response.success,
                "response": response.response,
                "timestamp": time.time(),
                "request_type": (
                    response.detected_request_type.value
                    if response.detected_request_type
                    else None
                ),
                "confidence": response.confidence_score,
                "execution_time": response.total_execution_time,
                "agents_used": response.agents_used,
                "suggested_actions": response.suggested_follow_ups,
            }

            # Add agent-specific responses for different request types
            agent_responses = {}
            for execution in response.agent_executions:
                if execution.success and execution.response:
                    agent_responses[f"{execution.agent_name}_response"] = (
                        execution.response
                    )

            if agent_responses:
                api_response.update(agent_responses)

            # Add scripture references if available
            if response.scripture_references:
                api_response["scripture_references"] = response.scripture_references

            # Add additional resources if available
            if response.additional_resources:
                api_response["additional_resources"] = response.additional_resources

            # Add error information if applicable
            if response.error:
                api_response["error"] = response.error

            return api_response

        except Exception as e:
            logger.error(f"Error converting orchestrator response: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "response": (
                    response.response
                    if hasattr(response, "response")
                    else "Error processing response"
                ),
                "timestamp": time.time(),
            }
