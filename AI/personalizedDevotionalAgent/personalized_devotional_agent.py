"""
Personalized Devotional Creator Agent

This agent creates highly personalized daily devotionals by analyzing:
- User's spiritual preferences and tradition
- Reading habits and history
- Chat conversation patterns
- Personal spiritual journey insights
- Current life circumstances

Features:
- Daily personalized devotionals with scripture grounding
- AI-generated daily themes based on user context
- Practical action steps for spiritual application
- Adaptive content based on user engagement
"""

import asyncio
import logging
import os
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional
import json
import random

from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Try to import LLM clients
try:
    from openai import AsyncOpenAI

    OPENAI_AVAILABLE = True
except ImportError:
    logging.warning("OpenAI client not available. Some features may be limited.")
    OPENAI_AVAILABLE = False

try:
    from groq import AsyncGroq

    GROQ_AVAILABLE = True
except ImportError:
    logging.warning("Groq client not available. Some features may be limited.")
    GROQ_AVAILABLE = False

from .schemas import (
    PersonalizedDevotionalRequest,
    PersonalizedDevotionalResponse,
    SermonRequest,
    SermonResponse,
    ReadingHabit,
    ChatInsight,
    DevotionalLength,
    SermonLength,
)

logger = logging.getLogger(__name__)


class PersonalizedDevotionalAgent(BaseAgent):
    """
    Specialized agent for creating personalized devotionals and sermons
    """

    def __init__(self):
        super().__init__(name="PersonalizedDevotionalCreator")
        self.agent_name = "PersonalizedDevotionalCreator"
        self.version = "1.0.0"

        # Set up LLM client
        self._setup_llm_client()

        # Scripture books organized by themes for better selection
        self.scripture_themes = {
            "comfort": ["Psalms", "Isaiah", "2 Corinthians", "1 Peter"],
            "guidance": ["Proverbs", "Psalms", "James", "John"],
            "strength": ["Philippians", "Ephesians", "Joshua", "Isaiah"],
            "faith": ["Hebrews", "Romans", "1 John", "Matthew"],
            "love": ["1 Corinthians", "1 John", "John", "Romans"],
            "peace": ["John", "Philippians", "Romans", "Isaiah"],
            "growth": ["2 Peter", "Colossians", "Ephesians", "1 Timothy"],
            "prayer": ["Matthew", "Luke", "1 Thessalonians", "James"],
        }

        # Devotional templates based on length
        self.length_templates = {
            DevotionalLength.SHORT: {
                "target_words": 150,
                "structure": "simple",
                "reflection_questions": 1,
            },
            DevotionalLength.MEDIUM: {
                "target_words": 300,
                "structure": "standard",
                "reflection_questions": 2,
            },
            DevotionalLength.LONG: {
                "target_words": 500,
                "structure": "detailed",
                "reflection_questions": 3,
            },
            DevotionalLength.EXTENDED: {
                "target_words": 800,
                "structure": "comprehensive",
                "reflection_questions": 4,
            },
        }

    def _setup_llm_client(self):
        """Set up the LLM client based on available APIs"""
        # Prefer Groq if available
        if GROQ_AVAILABLE:
            groq_api_key = os.environ.get("GROQ_API_KEY")
            if groq_api_key:
                self.llm_client = AsyncGroq(api_key=groq_api_key)
                self.llm_provider = "groq"
                self.model = "meta-llama/llama-4-scout-17b-16e-instruct"  # Using the same model as chatbot
                logger.info("PersonalizedDevotionalAgent using Groq LLM client")
                return

        # Fall back to OpenAI if available
        if OPENAI_AVAILABLE:
            openai_api_key = os.environ.get("OPENAI_API_KEY")
            if openai_api_key:
                self.llm_client = AsyncOpenAI(api_key=openai_api_key)
                self.llm_provider = "openai"
                self.model = "gpt-3.5-turbo"
                logger.info("PersonalizedDevotionalAgent using OpenAI LLM client")
                return

        # If no API client is available
        self.llm_client = None
        self.llm_provider = None
        self.model = None
        logger.warning(
            "No LLM client available. PersonalizedDevotionalAgent will return placeholder content."
        )

    async def process(self, request: AgentRequest) -> AgentResponse:
        """
        Main process method required by BaseAgent abstract class.
        Routes to the specific process_request method.
        """
        return await self.process_request(request)

    async def process_request(self, request: AgentRequest) -> AgentResponse:
        """
        Process devotional generation request from orchestrator
        """
        try:
            # Extract personalized devotional request from metadata
            personalized_request = self._extract_personalized_request(request)

            # Generate personalized devotional
            devotional_response = await self.generate_personalized_devotional(
                personalized_request
            )

            # Generate sermon if requested
            if personalized_request.include_sermon:
                sermon_request = SermonRequest(
                    user_id=personalized_request.user_id,
                    devotional_theme=devotional_response.title,
                    scripture_references=devotional_response.scripture_references,
                    length=personalized_request.sermon_length,
                    user_preferences=personalized_request.user_preferences,
                )
                sermon_response = await self.generate_sermon(sermon_request)
                devotional_response.sermon_outline = sermon_response.sermon_outline
                devotional_response.sermon_full_text = sermon_response.full_text

            return AgentResponse(
                request_id=request.request_id,
                content=devotional_response.dict(),
                metadata={
                    "agent": self.agent_name,
                    "version": self.version,
                    "generated_at": datetime.utcnow().isoformat(),
                    "personalization_applied": True,
                    "includes_sermon": personalized_request.include_sermon,
                },
            )

        except Exception as e:
            logger.error(f"Error generating personalized devotional: {e}")
            raise

    def _extract_personalized_request(
        self, request: AgentRequest
    ) -> PersonalizedDevotionalRequest:
        """Extract and build PersonalizedDevotionalRequest from AgentRequest"""

        metadata = request.metadata or {}

        # Extract user preferences
        personalization = metadata.get("personalization", {})
        user_prefs = personalization.get("user_preferences", {})

        # Extract reading habits
        reading_habit_data = metadata.get("reading_habit", {})
        reading_habit = (
            ReadingHabit(**reading_habit_data) if reading_habit_data else ReadingHabit()
        )

        # Extract chat insights
        chat_insights_data = metadata.get("chat_insights", {})
        chat_insights = (
            ChatInsight(**chat_insights_data) if chat_insights_data else ChatInsight()
        )

        return PersonalizedDevotionalRequest(
            user_id=request.user_id,
            user_preferences=user_prefs,
            reading_habit=reading_habit,
            chat_insights=chat_insights,
            length=DevotionalLength(metadata.get("length", "medium")),
            focus_theme=metadata.get("theme") or request.query,
            include_sermon=metadata.get("include_sermon", False),
            sermon_length=SermonLength(metadata.get("sermon_length", "outline")),
            preferred_books=metadata.get("preferred_books", []),
            avoid_recent_passages=metadata.get("avoid_recent_passages", True),
            scripture_depth=metadata.get("scripture_depth", "balanced"),
            special_occasions=metadata.get("special_occasions", []),
            current_life_season=metadata.get("life_season"),
        )

    async def generate_personalized_devotional(
        self, request: PersonalizedDevotionalRequest
    ) -> PersonalizedDevotionalResponse:
        """
        Generate a personalized devotional based on user data
        """
        try:
            # Analyze user context for personalization
            context = await self._analyze_user_context(request)

            # Select appropriate scripture
            scripture_refs = await self._select_personalized_scripture(request, context)

            # Generate devotional content with AI-powered daily theme
            devotional_content = await self._generate_devotional_content(
                request, context, scripture_refs
            )

            # Generate reflection questions
            reflection_questions = await self._generate_reflection_questions(
                request, context
            )

            return PersonalizedDevotionalResponse(
                title=devotional_content["title"],
                anchor_verse=devotional_content.get("anchor_verse"),
                daily_theme=devotional_content.get("daily_theme"),
                scripture_references=scripture_refs,
                opening_prayer=devotional_content["opening_prayer"],
                devotional_text=devotional_content["text"],
                reflection_questions=devotional_content.get(
                    "reflection_questions", reflection_questions
                ),
                action_step=devotional_content.get("action_step"),
                closing_prayer=devotional_content["closing_prayer"],
                personalization_factors=context["personalization_factors"],
                spiritual_focus_areas=context["focus_areas"],
                generated_at=datetime.utcnow(),
                estimated_reading_time=self._estimate_reading_time(request.length),
                difficulty_level=context["difficulty_level"],
                generation_source=self.agent_name,
            )

        except Exception as e:
            logger.error(f"Error in generate_personalized_devotional: {e}")
            raise

    async def _analyze_user_context(
        self, request: PersonalizedDevotionalRequest
    ) -> Dict[str, Any]:
        """
        Analyze user's spiritual context for intelligent daily theme generation
        """
        context = {
            "personalization_factors": [],
            "focus_areas": [],
            "difficulty_level": "intermediate",
            "spiritual_themes": [],
            "life_context": [],
            "emotional_indicators": [],
            "growth_areas": [],
        }

        # Analyze user preferences
        if request.user_preferences:
            context["personalization_factors"].append("spiritual_tradition")
            tradition = request.user_preferences.get("spiritual_tradition", "").lower()
            if tradition:
                context["spiritual_themes"].append(f"{tradition}_tradition")

        # Analyze reading habits for theme insights
        if request.reading_habit:
            if request.reading_habit.favorite_books:
                context["personalization_factors"].append("favorite_books")
                # Map favorite books to spiritual themes
                for book in request.reading_habit.favorite_books:
                    if book.lower() in ["psalms", "lamentations"]:
                        context["spiritual_themes"].extend(
                            ["comfort", "worship", "emotional_processing"]
                        )
                    elif book.lower() in ["proverbs", "ecclesiastes"]:
                        context["spiritual_themes"].extend(
                            ["wisdom", "practical_living"]
                        )
                    elif book.lower() in ["romans", "ephesians", "philippians"]:
                        context["spiritual_themes"].extend(
                            ["doctrine", "spiritual_growth", "joy"]
                        )
                    elif book.lower() in ["john", "1 john"]:
                        context["spiritual_themes"].extend(
                            ["love", "relationship_with_god"]
                        )

            if request.reading_habit.current_study_topics:
                context["personalization_factors"].append("current_studies")
                context["focus_areas"].extend(
                    request.reading_habit.current_study_topics
                )

            if (
                request.reading_habit.reading_streak_days
                and request.reading_habit.reading_streak_days > 30
            ):
                context["growth_areas"].append("consistent_discipleship")

        # Analyze chat insights for emotional and spiritual state
        if request.chat_insights:
            if request.chat_insights.recent_questions:
                context["personalization_factors"].append("recent_spiritual_questions")
                # Extract themes from questions
                for question in request.chat_insights.recent_questions:
                    question_lower = question.lower()
                    if any(
                        word in question_lower
                        for word in ["worry", "anxious", "stress", "fear"]
                    ):
                        context["emotional_indicators"].extend(
                            ["anxiety", "need_for_peace"]
                        )
                    if any(
                        word in question_lower
                        for word in ["purpose", "direction", "calling"]
                    ):
                        context["spiritual_themes"].append("guidance")
                    if any(
                        word in question_lower for word in ["doubt", "faith", "believe"]
                    ):
                        context["spiritual_themes"].append("faith_struggle")

            if request.chat_insights.spiritual_concerns:
                context["personalization_factors"].append("spiritual_concerns")
                context["focus_areas"].extend(request.chat_insights.spiritual_concerns)

            if request.chat_insights.emotional_state_indicators:
                context["emotional_indicators"].extend(
                    request.chat_insights.emotional_state_indicators
                )

        # Analyze life season context
        if request.current_life_season:
            context["life_context"].append(request.current_life_season)
            season = request.current_life_season.lower()
            if "transition" in season or "change" in season:
                context["spiritual_themes"].extend(
                    ["guidance", "trust", "new_beginnings"]
                )
            if "loss" in season or "grief" in season:
                context["spiritual_themes"].extend(["comfort", "hope", "healing"])
            if "growth" in season or "success" in season:
                context["spiritual_themes"].extend(
                    ["gratitude", "stewardship", "humility"]
                )

        # Determine primary spiritual focus based on analysis
        if context["emotional_indicators"]:
            if (
                "anxiety" in context["emotional_indicators"]
                or "stress" in context["emotional_indicators"]
            ):
                context["focus_areas"].insert(0, "peace")
            if (
                "joy" in context["emotional_indicators"]
                or "grateful" in context["emotional_indicators"]
            ):
                context["focus_areas"].insert(0, "gratitude")

        # Set difficulty level based on reading habits
        if request.reading_habit and request.reading_habit.reading_streak_days:
            if request.reading_habit.reading_streak_days > 90:
                context["difficulty_level"] = "advanced"
            elif request.reading_habit.reading_streak_days < 14:
                context["difficulty_level"] = "beginner"

        return context

    async def _select_personalized_scripture(
        self, request: PersonalizedDevotionalRequest, context: Dict[str, Any]
    ) -> List[str]:
        """
        Select scripture references based on user's spiritual profile
        """
        potential_themes = []

        # Primary theme from request
        if request.focus_theme:
            potential_themes.append(request.focus_theme.lower())

        # Add themes from context analysis
        potential_themes.extend(
            [theme.lower() for theme in context.get("spiritual_themes", [])]
        )

        # Add themes from focus areas
        for focus in context.get("focus_areas", []):
            if focus.lower() in ["comfort", "growth", "prayer", "community"]:
                potential_themes.append(focus.lower())

        # Default themes if none identified
        if not potential_themes:
            potential_themes = ["faith", "guidance", "peace"]

        # Select theme and corresponding scripture books
        selected_theme = potential_themes[0] if potential_themes else "faith"

        # Map themes to scripture categories
        theme_mapping = {
            "comfort": "comfort",
            "peace": "peace",
            "guidance": "guidance",
            "faith": "faith",
            "love": "love",
            "growth": "growth",
            "prayer": "prayer",
            "strength": "strength",
        }

        scripture_category = theme_mapping.get(selected_theme, "faith")
        preferred_books = self.scripture_themes.get(
            scripture_category, self.scripture_themes["faith"]
        )

        # Filter by user's preferred books if available
        if request.reading_habit and request.reading_habit.favorite_books:
            user_books = [book.title() for book in request.reading_habit.favorite_books]
            preferred_books = [
                book for book in preferred_books if book in user_books
            ] or preferred_books

        # Return a selection of references
        return preferred_books[:2]  # Return top 2 most relevant books

    async def _generate_devotional_content(
        self,
        request: PersonalizedDevotionalRequest,
        context: Dict[str, Any],
        scripture_refs: List[str],
    ) -> Dict[str, str]:
        """
        Generate the main devotional content with AI-powered daily theme
        """
        template_config = self.length_templates[request.length]
        target_words = template_config["target_words"]

        # Build comprehensive personalized prompt
        personalized_prompt = self._build_personalized_prompt(
            request, context, scripture_refs
        )

        # Generate content using AI
        return await self._generate_ai_content(personalized_prompt, target_words)

    def _build_personalized_prompt(
        self,
        request: PersonalizedDevotionalRequest,
        context: Dict[str, Any],
        scripture_refs: List[str],
    ) -> str:
        """
        Build a comprehensive personalized prompt for AI content generation with rich context
        """
        prompt_parts = []

        # User Profile Summary
        prompt_parts.append("DEEP USER SPIRITUAL PROFILE:")

        # Personal Information
        user_name = request.user_preferences.get("display_name", "")
        if user_name:
            prompt_parts.append(
                f"- Name: {user_name} (use personally when appropriate)"
            )

        # Spiritual tradition and preferences with detailed context
        if request.user_preferences:
            tradition = request.user_preferences.get("spiritual_tradition", "Christian")
            prompt_parts.append(f"- Spiritual tradition: {tradition}")

            comm_style = request.user_preferences.get(
                "communication_style", "conversational"
            )
            prompt_parts.append(f"- Communication style: {comm_style}")

            if comm_style == "gentle":
                prompt_parts.append(
                    "  * Use nurturing, comforting tone; avoid challenging language"
                )
            elif comm_style == "formal":
                prompt_parts.append(
                    "  * Use reverent, traditional theological language"
                )
            elif comm_style == "conversational":
                prompt_parts.append(
                    "  * Use warm, accessible language like talking with a trusted friend"
                )

            bible_version = request.user_preferences.get(
                "preferred_bible_version", "ESV"
            )
            prompt_parts.append(f"- Preferred Bible version: {bible_version}")

            interests = request.user_preferences.get("interests", [])
            if interests:
                prompt_parts.append(f"- Spiritual interests: {', '.join(interests)}")

        # Reading habits and spiritual maturity indicators
        prompt_parts.append("\nSPIRITUAL MATURITY INDICATORS:")
        if request.reading_habit:
            if request.reading_habit.reading_streak_days:
                streak = request.reading_habit.reading_streak_days
                if streak > 30:
                    prompt_parts.append(
                        f"- Consistent reader: {streak} day streak (mature believer)"
                    )
                elif streak > 7:
                    prompt_parts.append(
                        f"- Regular reader: {streak} day streak (growing in faith)"
                    )
                else:
                    prompt_parts.append(
                        f"- New to regular reading: {streak} days (gentle encouragement needed)"
                    )

            if request.reading_habit.favorite_books:
                books = request.reading_habit.favorite_books
                prompt_parts.append(f"- Favorite Bible books: {', '.join(books)}")

                # Provide context for personalization
                if any(
                    book.lower() in ["psalms", "ecclesiastes", "job"] for book in books
                ):
                    prompt_parts.append(
                        "  * Drawn to wisdom/emotional processing - appreciates depth and honesty about struggle"
                    )
                if any(
                    book.lower() in ["romans", "ephesians", "colossians"]
                    for book in books
                ):
                    prompt_parts.append(
                        "  * Enjoys doctrinal content - can handle theological depth"
                    )
                if any(book.lower() in ["matthew", "luke", "john"] for book in books):
                    prompt_parts.append(
                        "  * Loves Jesus' teachings - focus on relational aspects of faith"
                    )

            if request.reading_habit.current_study_topics:
                prompt_parts.append(
                    f"- Current study focus: {', '.join(request.reading_habit.current_study_topics)}"
                )

        # Current spiritual and emotional state with context
        prompt_parts.append("\nCURRENT SPIRITUAL & LIFE CONTEXT:")
        if request.chat_insights:
            if request.chat_insights.recent_questions:
                questions = request.chat_insights.recent_questions[:3]
                prompt_parts.append(
                    f"- Recent spiritual questions: {'; '.join(questions)}"
                )
                prompt_parts.append(
                    "  * Address these underlying concerns in the devotional"
                )

            if request.chat_insights.spiritual_concerns:
                concerns = request.chat_insights.spiritual_concerns
                prompt_parts.append(
                    f"- Current spiritual concerns: {', '.join(concerns)}"
                )

            if request.chat_insights.emotional_state_indicators:
                emotions = request.chat_insights.emotional_state_indicators
                prompt_parts.append(
                    f"- Emotional state indicators: {', '.join(emotions)}"
                )

                # Provide guidance for tone
                if any(
                    emotion in emotions
                    for emotion in ["anxiety", "stress", "overwhelm"]
                ):
                    prompt_parts.append(
                        "  * TONE: Gentle comfort, peace-focused, stress acknowledgment"
                    )
                elif any(
                    emotion in emotions
                    for emotion in ["joy", "gratitude", "celebration"]
                ):
                    prompt_parts.append(
                        "  * TONE: Celebratory, thanksgiving-focused, maintain momentum"
                    )
                elif any(
                    emotion in emotions
                    for emotion in ["doubt", "confusion", "questioning"]
                ):
                    prompt_parts.append(
                        "  * TONE: Patient understanding, gentle guidance, affirm questions are normal"
                    )

        # Life context for practical application
        if request.current_life_season:
            prompt_parts.append(f"- Current life season: {request.current_life_season}")

            # Add context for different life seasons
            season_lower = request.current_life_season.lower()
            if "student" in season_lower:
                prompt_parts.append(
                    "  * Include study/exam stress, identity formation, future planning themes"
                )
            elif "parent" in season_lower:
                prompt_parts.append(
                    "  * Include family dynamics, time management, modeling faith themes"
                )
            elif "work" in season_lower or "career" in season_lower:
                prompt_parts.append(
                    "  * Include workplace integrity, purpose in work, work-life balance themes"
                )
            elif "retired" in season_lower:
                prompt_parts.append(
                    "  * Include wisdom sharing, health concerns, legacy themes"
                )

        # Focus theme and primary spiritual need
        if request.focus_theme:
            prompt_parts.append(f"- PRIMARY SPIRITUAL FOCUS: {request.focus_theme}")
            prompt_parts.append(
                "  * Make this the central theme that everything else supports"
            )

        # AI-identified patterns for deeper personalization
        if context.get("spiritual_themes"):
            unique_themes = list(set(context["spiritual_themes"][:4]))
            prompt_parts.append(
                f"- AI-identified spiritual patterns: {', '.join(unique_themes)}"
            )

        # Scripture guidance
        if scripture_refs:
            prompt_parts.append(f"- Consider verses from: {', '.join(scripture_refs)}")

        # Detailed generation instructions
        prompt_parts.append("\n" + "=" * 50)
        prompt_parts.append("MASTERFUL DEVOTIONAL CREATION INSTRUCTIONS:")
        prompt_parts.append("=" * 50)
        prompt_parts.append(
            "Using ALL the context above, create a devotional that feels like it was written specifically for this person's heart and current life situation."
        )
        prompt_parts.append("\nKey Personalization Elements:")
        prompt_parts.append(
            "1. Address their specific spiritual tradition and communication style"
        )
        prompt_parts.append(
            "2. Connect to their current life season and emotional state"
        )
        prompt_parts.append("3. Build on their biblical knowledge level and interests")
        prompt_parts.append("4. Speak to their recent questions and spiritual concerns")
        prompt_parts.append("5. Use scenarios and examples that fit their daily life")
        prompt_parts.append(
            "6. Choose an action step that matches their spiritual maturity and style"
        )

        return "\n".join(prompt_parts)

    async def _generate_ai_content(
        self, prompt: str, target_words: int
    ) -> Dict[str, str]:
        """
        Generate AI content with intelligent daily theme creation
        """
        if not self.llm_client:
            logger.warning(
                "No LLM client available, returning enhanced placeholder content"
            )
            return {
                "title": "Be Still and Know",
                "anchor_verse": "Be still, and know that I am God. - Psalm 46:10",
                "daily_theme": "In life's busyness, God's peace is found in quiet moments with Him.",
                "opening_prayer": "Gracious God, quiet my anxious thoughts so I can hear Your voice and walk in Your peace. Amen.",
                "text": "In our busy lives, it's easy to miss God's gentle whispers. Psalm 46:10 reminds us that peace comes when we slow down and remember who is in control. Whatever your schedule holds today, God's presence is already with you. His power is greater than your challenges, and His love surrounds you even in uncertainty. Take time today to pause, breathe, and remember that the Creator of the universe cares deeply about every detail of your life.",
                "action_step": "Take 3 minutes today to pause, breathe deeply, and say: 'Lord, I trust You.'",
                "reflection_questions": [
                    "What part of your day do you need to 'be still' and invite God into?",
                    "How can remembering God's presence change the way you approach today's challenges?",
                ],
                "closing_prayer": "Lord, thank You for being my refuge. Help me to pause and seek You today. May my life reflect Your peace to those around me. In Jesus' name, Amen.",
            }

        try:
            # Create a comprehensive prompt for rich devotional generation
            system_prompt = """You are a masterful Christian devotional writer who creates deeply personal, transformative daily devotionals. Your devotionals are known for their:

EXCEPTIONAL QUALITIES:
- VIVID, SENSORY LANGUAGE: Use concrete imagery and emotional resonance
- SCRIPTURE GROUNDING: Provide historical/cultural context for verses (1-2 lines)
- PERSONALIZED DEPTH: Reflect user's spiritual journey, life context, and current needs
- RELATIONAL TONE: Write as a caring spiritual mentor who knows their heart
- PRACTICAL WISDOM: Connect ancient truth to modern daily experiences
- EMOTIONAL INTELLIGENCE: Address their real struggles and celebrations

CONTENT REQUIREMENTS:
- 300-400 words for main devotional text (rich, substantive content)
- Include concrete, relatable scenarios they face
- Use "when...when...when" patterns for vivid situation painting  
- Rotate action step styles: prayer, kindness acts, meditation, journaling, verse memorization
- Create circular closure: ending connects back to opening verse/theme
- Add scripture context/background when helpful

Respond ONLY with a JSON object in this exact format:
{
  "title": "Compelling, personal title that reflects their spiritual journey",
  "anchor_verse": "Full verse text with reference (e.g., 'Be still, and know that I am God.' - Psalm 46:10)",
  "daily_theme": "One compelling sentence that captures their personalized spiritual focus for today",
  "scripture_context": "Brief 1-2 line background/context for the verse when helpful (optional, can be empty string)",
  "opening_prayer": "Personal, heartfelt opening prayer (2-3 sentences) that acknowledges their current life situation",
  "devotional_text": "Rich, vivid, personally relevant devotional content (300-400 words) with sensory language, specific scenarios, and emotional depth",
  "reflection_questions": ["Deep, personally relevant question 1", "Practical application question 2"],
  "action_step": "One specific, creative, personally meaningful action they can take today (vary the style: prayer, kindness, meditation, journaling)",
  "closing_prayer": "Circular closing prayer (2-3 sentences) that connects back to the verse/theme and speaks to their heart"
}

Do not include any other text or formatting outside of this JSON structure."""

            # Create a comprehensive personalized prompt
            user_prompt = f"""Create a masterful daily devotional for this person based on their spiritual profile:

DEEP PERSONALIZATION CONTEXT:
{prompt}

EXCELLENCE STANDARDS:
- DEPTH: 300-400 words of rich, substantive devotional content
- PERSONALIZATION: Directly address their spiritual tradition, communication style, and life context
- VIVID LANGUAGE: Use sensory details and concrete scenarios they face daily
- EMOTIONAL RESONANCE: Speak to their heart with warmth, understanding, and gentle challenge
- SCRIPTURE FOUNDATION: Choose a verse that perfectly speaks to their current spiritual needs
- PRACTICAL WISDOM: Bridge ancient biblical truth with their modern daily experiences
- CREATIVE ACTION: Provide a fresh, personally meaningful action step (not generic)

WRITING TECHNIQUES TO USE:
1. Open with their name if appropriate and honor their spiritual tradition
2. Use "When you..." patterns to paint vivid, relatable scenarios
3. Include specific life contexts (work stress, family moments, quiet times, etc.)
4. Add brief scripture context when it enriches understanding
5. Rotate action step styles: contemplative, active service, journaling, prayer variations
6. Create circular closure connecting ending back to opening verse/theme
7. Use warm, mentor-like tone that shows you understand their journey

FINAL GOAL: Create a devotional so personally meaningful they feel like you wrote it specifically for their heart and current life season."""

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            # Make the LLM call
            response = await self.llm_client.chat.completions.create(
                messages=messages, model=self.model, temperature=0.7, max_tokens=2000
            )

            response_text = response.choices[0].message.content.strip()

            # Try to extract JSON from response (handle cases where LLM adds extra text)
            json_content = self._extract_json_from_response(response_text)

            if json_content:
                try:
                    content_data = json.loads(json_content)

                    # Validate required fields for the new structure
                    required_fields = [
                        "title",
                        "anchor_verse",
                        "daily_theme",
                        "opening_prayer",
                        "devotional_text",
                        "action_step",
                        "closing_prayer",
                    ]
                    if all(field in content_data for field in required_fields):
                        logger.info("Successfully parsed JSON response from LLM")
                        # Map the LLM response to our expected format
                        return {
                            "title": content_data["title"],
                            "anchor_verse": content_data["anchor_verse"],
                            "daily_theme": content_data["daily_theme"],
                            "scripture_context": content_data.get(
                                "scripture_context", ""
                            ),
                            "opening_prayer": content_data["opening_prayer"],
                            "text": content_data["devotional_text"],
                            "action_step": content_data["action_step"],
                            "reflection_questions": content_data.get(
                                "reflection_questions", []
                            ),
                            "closing_prayer": content_data["closing_prayer"],
                        }
                    else:
                        logger.warning(
                            f"LLM response missing required fields: {[f for f in required_fields if f not in content_data]}"
                        )

                except json.JSONDecodeError as e:
                    logger.warning(f"Failed to parse extracted JSON: {e}")
            else:
                logger.warning("Could not extract valid JSON from LLM response")

            # Log the raw response for debugging
            logger.warning(
                f"Failed to parse LLM response. Raw response starts with: {response_text[:100]}..."
            )
            # Try to extract content manually if JSON parsing fails
            return self._extract_content_from_text(response_text, target_words)

        except Exception as e:
            logger.error(f"Error calling LLM for devotional generation: {e}")

        # Enhanced fallback content if LLM call fails
        return {
            "title": "Walking in God's Unwavering Faithfulness",
            "anchor_verse": "The Lord your God is with you, the Mighty Warrior who saves. He will take great delight in you; in his love he will no longer rebuke you, but will rejoice over you with singing. - Zephaniah 3:17",
            "daily_theme": "Even when life feels uncertain, God's faithful presence surrounds you with unshakeable love and strength.",
            "scripture_context": "Zephaniah spoke these words to God's people during a time of uncertainty, reminding them that their God was not distant but intimately involved in their lives.",
            "opening_prayer": "Lord, in this moment of quiet, help me feel Your nearness. When my heart is anxious or weary, remind me that You are the Mighty Warrior who fights for me. Amen.",
            "text": f"""When you wake in the stillness of morning, when stress presses in during your workday, or when loneliness whispers in the evening quiet—God's presence surrounds you. This isn't just poetic language; it's the bedrock reality of your faith.

Zephaniah's words came to people who felt forgotten, who wondered if God still cared about their daily struggles. Sound familiar? In our fast-paced world, it's easy to feel like God is managing global affairs while missing the details of your personal story. But notice the intimacy in this verse: He "takes great delight" in you. Not in humanity as a concept, but in you—with your specific dreams, fears, and the way you laugh when something catches you off guard.

The phrase "Mighty Warrior" might sound distant, but warriors in ancient times were protectors of those they loved. God isn't just powerful in some cosmic sense; His strength is personally invested in your wellbeing. When anxiety creeps in during that difficult conversation at work, when you're trying to make ends meet this month, or when you're caring for someone you love—His warrior heart is engaged on your behalf.

What transforms this from nice theology to lived reality is remembering that God "rejoices over you with singing." Picture that: the Creator of galaxies singing over your small victories, your growth, your faithfulness in ordinary moments. You are not an afterthought in God's grand plan; you are His beloved, and He celebrates you.""",
            "action_step": "Set three gentle reminders on your phone today with the words 'God delights in me.' When they appear, pause for ten seconds, smile, and let that truth settle into your heart.",
            "reflection_questions": [
                "In what area of my life do I most need to remember that God is fighting for me as my Mighty Warrior?",
                "How does knowing God rejoices over me change how I see myself today?",
            ],
            "closing_prayer": "Father, just as Zephaniah reminded Your people of Your faithful love, help me rest in that same truth today. When I feel small or forgotten, whisper again that You delight in me. In Jesus' name, Amen.",
        }

    def _extract_json_from_response(self, text: str) -> Optional[str]:
        """
        Extract JSON object from LLM response that might contain extra text or markdown
        """
        text = text.strip()

        # Remove markdown code blocks if present
        if text.startswith("```json"):
            text = text[7:].strip()
        elif text.startswith("```"):
            text = text[3:].strip()

        if text.endswith("```"):
            text = text[:-3].strip()

        # Try parsing the cleaned text
        try:
            json.loads(text)
            return text
        except json.JSONDecodeError:
            pass

        # If that fails, try to extract JSON using bracket matching
        # Find the first { and count brackets to find the matching }
        start_idx = text.find("{")
        if start_idx == -1:
            return None

        bracket_count = 0
        end_idx = -1
        in_string = False
        escape_next = False

        for i in range(start_idx, len(text)):
            char = text[i]

            if escape_next:
                escape_next = False
                continue

            if char == "\\":
                escape_next = True
                continue

            if char == '"' and not escape_next:
                in_string = not in_string
                continue

            if not in_string:
                if char == "{":
                    bracket_count += 1
                elif char == "}":
                    bracket_count -= 1
                    if bracket_count == 0:
                        end_idx = i
                        break

        if end_idx != -1:
            potential_json = text[start_idx : end_idx + 1]
            try:
                json.loads(potential_json)
                return potential_json
            except json.JSONDecodeError:
                pass

        return None

    def _extract_content_from_text(
        self, text: str, target_words: int
    ) -> Dict[str, str]:
        """
        Extract devotional content from plain text if JSON parsing fails
        Provide fallback content rather than raw JSON
        """
        return {
            "title": "God's Faithful Presence",
            "anchor_verse": "The Lord your God is with you, the Mighty Warrior who saves. - Zephaniah 3:17",
            "daily_theme": "God's presence is your strength in every circumstance today.",
            "opening_prayer": "Lord, thank You for Your constant presence. Help me feel Your nearness and draw strength from You today. Amen.",
            "text": "God's presence is with you in every moment of this day. He sees your struggles and celebrates your victories. In the midst of life's uncertainties, we can find peace knowing that our Heavenly Father walks beside us. His love is constant, His faithfulness endures, and His strength is available to us when we feel weak. Trust in His unfailing love and let His peace guard your heart. You are never alone, for the Creator of all things is committed to your growth and well-being.",
            "action_step": "Throughout the day, pause and whisper 'God, You are with me' whenever you feel stressed or uncertain.",
            "reflection_questions": [
                "How does knowing God is with you change your perspective on today's challenges?",
                "Where do you most need to feel God's presence in your life right now?",
            ],
            "closing_prayer": "Father, thank You for never leaving me. Help me live today with confidence in Your presence and love. In Jesus' name, Amen.",
        }

    async def _generate_reflection_questions(
        self, request: PersonalizedDevotionalRequest, context: Dict[str, Any]
    ) -> List[str]:
        """
        Generate personalized reflection questions
        """
        template_config = self.length_templates[request.length]
        num_questions = template_config["reflection_questions"]

        # Base questions that can be personalized
        question_templates = [
            "How does today's message speak to your current spiritual journey?",
            "What is one way you can apply this truth in your daily life?",
            "How can you share this encouragement with someone in your community?",
            "What step of faith is God calling you to take today?",
        ]

        # Personalize based on context
        if context.get("focus_areas"):
            if "prayer" in context["focus_areas"]:
                question_templates.append(
                    "How can you deepen your prayer life based on today's reflection?"
                )
            if "community" in context["focus_areas"]:
                question_templates.append(
                    "How can you strengthen your connections with others in faith?"
                )
            if "growth" in context["focus_areas"]:
                question_templates.append(
                    "What area of spiritual growth is God highlighting for you?"
                )

        return question_templates[:num_questions]

    def _estimate_reading_time(self, length: DevotionalLength) -> int:
        """Estimate reading time in minutes"""
        time_mapping = {
            DevotionalLength.SHORT: 3,
            DevotionalLength.MEDIUM: 6,
            DevotionalLength.LONG: 12,
            DevotionalLength.EXTENDED: 20,
        }
        return time_mapping.get(length, 6)

    async def generate_sermon(self, request: SermonRequest) -> SermonResponse:
        """
        Generate sermon content based on devotional theme
        """
        try:
            # Build sermon context
            sermon_context = await self._build_sermon_context(request)

            # Generate sermon content based on length
            if request.length == SermonLength.OUTLINE:
                sermon_content = await self._generate_sermon_outline(
                    request, sermon_context
                )
            else:
                sermon_content = await self._generate_full_sermon(
                    request, sermon_context
                )

            return SermonResponse(
                title=sermon_content["title"],
                main_scripture=(
                    request.scripture_references[0]
                    if request.scripture_references
                    else ""
                ),
                sermon_outline=sermon_content["outline"],
                full_text=sermon_content.get("full_text"),
                key_points=sermon_content["key_points"],
                introduction=sermon_content.get("introduction"),
                main_body=sermon_content.get("main_body"),
                conclusion=sermon_content.get("conclusion"),
                call_to_action=sermon_content.get("call_to_action"),
                estimated_delivery_time=self._estimate_sermon_time(request.length),
                difficulty_level=sermon_context["difficulty_level"],
                target_audience=request.audience,
                generated_at=datetime.utcnow(),
            )

        except Exception as e:
            logger.error(f"Error in generate_sermon: {e}")
            raise

    async def _build_sermon_context(self, request: SermonRequest) -> Dict[str, Any]:
        """Build context for sermon generation"""
        return {
            "difficulty_level": "intermediate",
            "style": getattr(request, "sermon_style", "expository"),
            "audience": getattr(request, "audience", "general"),
            "theme": request.devotional_theme,
        }

    async def _generate_sermon_outline(
        self, request: SermonRequest, context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Generate sermon outline"""
        return {
            "title": f"Sermon: {request.devotional_theme}",
            "outline": "I. Introduction\nII. Main Point 1\nIII. Main Point 2\nIV. Application\nV. Conclusion",
            "key_points": ["Point 1", "Point 2", "Application"],
        }

    async def _generate_full_sermon(
        self, request: SermonRequest, context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Generate full sermon"""
        outline_content = await self._generate_sermon_outline(request, context)
        return {
            **outline_content,
            "full_text": f"Full sermon text for {request.devotional_theme} would be generated here.",
            "introduction": "Sermon introduction...",
            "main_body": "Main sermon content...",
            "conclusion": "Sermon conclusion...",
            "call_to_action": "Call to action...",
        }

    def _estimate_sermon_time(self, length: SermonLength) -> int:
        """Estimate sermon delivery time in minutes"""
        time_mapping = {
            SermonLength.OUTLINE: 0,
            SermonLength.SHORT: 15,
            SermonLength.STANDARD: 25,
            SermonLength.EXTENDED: 45,
        }
        return time_mapping.get(length, 25)
