"""
Public Devotional Agent

Generates daily devotionals for public consumption (all users).
These are broad, inspirational, and accessible to all spiritual maturity levels.
"""

import os
import logging
import json
from datetime import datetime
from typing import Dict, Any, Optional, List
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse
from devotionalCreatorAgent.verse_of_day import VerseOfTheDaySelector

# Import LLM client
import groq

logger = logging.getLogger("agent.public_devotional")


class PublicDevotionalAgent(BaseAgent):
    """
    Agent for creating public daily devotionals that appeal to a broad Christian audience.
    """

    def __init__(self):
        super().__init__(name="public_devotional", config={})
        self.verse_selector = VerseOfTheDaySelector()
        self.agent_name = "PublicDevotionalAgent"

        # Initialize LLM client
        groq_api_key = os.getenv("GROQ_API_KEY")
        if not groq_api_key:
            self.logger.warning("GROQ_API_KEY not found in environment variables")
        self.client = groq.Groq(api_key=groq_api_key)

    async def process(self, request) -> Dict[str, Any]:
        """
        Process a request to generate a public devotional.

        Args:
            request: AgentRequest containing query and metadata

        Returns:
            AgentResponse containing the generated devotional
        """
        try:
            # Extract date from metadata or use today
            date_str = request.metadata.get("date")
            if date_str:
                date = datetime.fromisoformat(date_str.replace("Z", "+00:00")).replace(
                    tzinfo=None
                )
            else:
                date = datetime.now()

            # Generate the devotional
            devotional_content = self.generate_public_devotional(date)

            # Return as AgentResponse format expected by orchestrator
            from baseAgent.base_agent import AgentResponse

            response = AgentResponse(
                success=True,
                content=devotional_content,
                metadata={
                    "date": date.strftime("%Y-%m-%d"),
                    "agent": "public_devotional",
                    "generated_by": request.metadata.get("generated_by", "system"),
                },
            )

            return response

        except Exception as e:
            self.logger.error(f"Error processing public devotional request: {e}")
            from baseAgent.base_agent import AgentResponse

            return AgentResponse(success=False, error=str(e), content=None)

    def generate_public_devotional(self, date: datetime = None) -> Dict[str, Any]:
        """
        Generate a public devotional for the specified date.

        Args:
            date: Date to generate devotional for (defaults to today)

        Returns:
            Dictionary containing the generated devotional
        """
        if date is None:
            date = datetime.now()

        logger.info(f"Generating public devotional for {date.strftime('%Y-%m-%d')}")

        try:
            # Get verse and theme for the day
            verse_info = self.verse_selector.select_verse(date=date)

            # Build the prompt for AI generation
            prompt = self._build_devotional_prompt(verse_info, date)

            # Generate devotional content using AI
            devotional_content = self._generate_ai_content(prompt)

            # Parse and structure the response
            structured_devotional = self._parse_devotional_response(
                devotional_content, verse_info, date
            )

            logger.info(
                f"Successfully generated public devotional for {date.strftime('%Y-%m-%d')}"
            )
            return structured_devotional

        except Exception as e:
            logger.error(f"Failed to generate public devotional: {str(e)}")
            raise

    def _build_devotional_prompt(
        self, verse_info: Dict[str, Any], date: datetime
    ) -> str:
        """
        Build the AI prompt for generating public devotional content.
        """
        special_day = verse_info.get("special_day")
        theme = verse_info.get("theme", "Daily Inspiration")
        verse_reference = verse_info.get("verse_reference")

        special_day_context = ""
        if special_day:
            special_day_context = f"\n\nToday is {special_day}, so please incorporate themes and reflections appropriate for this special day."

        prompt = f"""
You are creating a daily devotional for a broad Christian audience. This devotional will be read by people from various denominations, spiritual maturity levels, and backgrounds.

Date: {date.strftime('%A, %B %d, %Y')}
Anchor Verse: {verse_reference}
Theme: {theme}{special_day_context}

Please create a devotional with the following structure:

1. **Title**: Create an inspiring, accessible title (20-40 characters)

2. **Daily Theme**: A brief, uplifting theme statement (1-2 sentences)

3. **Opening Prayer**: A short prayer to begin the day (2-3 sentences)

4. **Devotional Text**: Main content (200-300 words) that:
   - Is accessible to all spiritual maturity levels
   - Focuses on hope, encouragement, and practical faith
   - Connects the anchor verse to daily life
   - Avoids denominational-specific language
   - Uses inclusive, welcoming tone

5. **Reflection Questions**: 2-3 thought-provoking questions for personal reflection

6. **Action Step**: One practical step readers can take today to live out the message

7. **Prayer Points**: 2-3 specific prayer points related to the theme

8. **Closing Prayer**: A brief closing prayer (2-3 sentences)

9. **Suggested Reading**: 1-2 additional scripture references for further study

Please format your response as a JSON object with these exact keys:
{{
    "title": "string",
    "daily_theme": "string", 
    "opening_prayer": "string",
    "devotional_text": "string",
    "reflection_questions": ["question1", "question2", "question3"],
    "action_step": "string",
    "prayer_points": ["point1", "point2", "point3"],
    "closing_prayer": "string",
    "next_suggested_reading": ["reference1", "reference2"]
}}

Make this devotional encouraging, biblically grounded, and relevant to modern life. Keep language simple but meaningful.
"""
        return prompt

    def _generate_ai_content(self, prompt: str) -> str:
        """
        Generate devotional content using AI.
        """
        try:
            # Use Groq to generate the devotional content
            response = self.client.chat.completions.create(
                model="llama-3.1-8b-instant",  # Use current available model
                messages=[
                    {
                        "role": "system",
                        "content": "You are a compassionate Christian author writing daily devotionals for a broad audience. Always respond with valid JSON in the exact format requested.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.7,  # Balanced creativity and consistency
                max_tokens=2000,
            )

            content = response.choices[0].message.content.strip()

            # Clean up any markdown formatting if present
            if content.startswith("```json"):
                content = content[7:-3].strip()
            elif content.startswith("```"):
                content = content[3:-3].strip()

            return content

        except Exception as e:
            self.logger.error(f"AI generation failed: {str(e)}")
            # Return a fallback JSON structure
            return json.dumps(
                {
                    "title": "Daily Inspiration",
                    "daily_theme": "Trust in God's faithful provision",
                    "opening_prayer": "Lord, open our hearts to receive your word today.",
                    "devotional_text": "God's word provides us with daily strength and guidance. In times of uncertainty, we can rest in His promises and find peace in His presence.",
                    "reflection_questions": [
                        "How is God working in my life today?",
                        "What am I grateful for right now?",
                    ],
                    "action_step": "Take a moment to thank God for one specific blessing.",
                    "prayer_points": ["For daily wisdom", "For grateful hearts"],
                    "closing_prayer": "Thank you, Lord, for your constant love. Amen.",
                    "next_suggested_reading": ["Psalm 23", "Philippians 4:13"],
                }
            )

    def _parse_devotional_response(
        self, ai_response: str, verse_info: Dict[str, Any], date: datetime
    ) -> Dict[str, Any]:
        """
        Parse and structure the AI response into a complete devotional.
        """
        try:
            # Parse JSON response from AI
            devotional_data = json.loads(ai_response)

            # Add metadata and verse information
            structured_devotional = {
                "date": date.strftime("%Y-%m-%d"),
                "anchor_verse": verse_info.get("verse_reference"),
                "special_day": verse_info.get("special_day"),
                "theme": verse_info.get("theme"),
                **devotional_data,
                "generated_at": datetime.now().isoformat(),
                "agent_version": "1.0",
            }

            # Validate required fields
            required_fields = [
                "title",
                "daily_theme",
                "devotional_text",
                "reflection_questions",
                "action_step",
            ]
            for field in required_fields:
                if (
                    field not in structured_devotional
                    or not structured_devotional[field]
                ):
                    raise ValueError(f"Missing required field: {field}")

            return structured_devotional

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse AI response as JSON: {str(e)}")
            # Return fallback devotional
            return self._create_fallback_devotional(verse_info, date)
        except Exception as e:
            logger.error(f"Failed to structure devotional: {str(e)}")
            raise

    def _create_fallback_devotional(
        self, verse_info: Dict[str, Any], date: datetime
    ) -> Dict[str, Any]:
        """
        Create a simple fallback devotional if AI generation fails.
        """
        verse_reference = verse_info.get("verse_reference", "Psalm 23:1")
        theme = verse_info.get("theme", "Daily Inspiration")

        return {
            "date": date.strftime("%Y-%m-%d"),
            "title": f"Daily Inspiration - {theme}",
            "anchor_verse": verse_reference,
            "daily_theme": f"Today we reflect on {theme} through God's word.",
            "opening_prayer": "Heavenly Father, open our hearts to receive your word today. Guide us in understanding and living out your truth.",
            "devotional_text": f"Today we turn to {verse_reference} for inspiration and guidance. God's word provides us with daily strength, wisdom, and hope. As we meditate on this passage, may we find encouragement for our journey and practical wisdom for the challenges we face. Let us remember that God is faithful and His promises are true.",
            "reflection_questions": [
                "How does this verse speak to my current situation?",
                "What is God teaching me through His word today?",
                "How can I apply this truth in my daily life?",
            ],
            "action_step": "Take a moment to memorize today's verse and recite it throughout the day.",
            "prayer_points": [
                "For wisdom to understand God's will",
                "For strength to face today's challenges",
                "For gratitude for God's faithfulness",
            ],
            "closing_prayer": "Lord, thank you for your word that guides and sustains us. Help us to live out these truths today. Amen.",
            "next_suggested_reading": ["Psalm 119:105", "2 Timothy 3:16"],
            "special_day": verse_info.get("special_day"),
            "theme": theme,
            "generated_at": datetime.now().isoformat(),
            "agent_version": "1.0",
            "fallback": True,
        }

    def validate_devotional(self, devotional: Dict[str, Any]) -> bool:
        """
        Validate that a devotional contains all required fields and meets quality standards.
        """
        required_fields = [
            "title",
            "devotional_text",
            "anchor_verse",
            "reflection_questions",
            "action_step",
        ]

        # Check required fields exist
        for field in required_fields:
            if field not in devotional or not devotional[field]:
                logger.warning(f"Devotional missing required field: {field}")
                return False

        # Check content length
        if len(devotional.get("devotional_text", "")) < 100:
            logger.warning("Devotional text too short")
            return False

        # Check questions format
        questions = devotional.get("reflection_questions", [])
        if not isinstance(questions, list) or len(questions) < 2:
            logger.warning("Insufficient reflection questions")
            return False

        return True
