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

4. **Devotional Text**: Main content (MUST be exactly 400 words) that:
   - Is accessible to all spiritual maturity levels
   - Focuses on hope, encouragement, and practical faith
   - Connects the anchor verse to daily life
   - Avoids denominational-specific language
   - Uses inclusive, welcoming tone
   - Contains 3-4 well-developed paragraphs with deep insights
   - Includes real-life examples and practical applications
   - Provides biblical context and historical background when relevant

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

IMPORTANT: The devotional_text must be exactly 400 words to provide rich, meaningful content. Write 3-4 well-developed paragraphs of substantial length. Expand on the theme with biblical context, historical background, practical applications, and modern relevance. Do not write short, superficial content. Make this devotional encouraging, biblically grounded, and deeply relevant to modern life. Keep language simple but profound.

CRITICAL JSON FORMATTING: Ensure all text in the JSON is properly escaped. Do not include any unescaped quotes, newlines, or control characters in the strings. Use proper JSON escape sequences for any special characters.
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
                        "content": "You are a compassionate Christian author writing daily devotionals for a broad audience. Write substantial, in-depth content that provides rich spiritual insights. The main devotional text should be exactly 400 words with 3-4 paragraphs. Always respond with valid JSON in the exact format requested. CRITICAL: Do NOT use quotation marks (\") in any of the text content - use apostrophes (') instead. Ensure all JSON strings are properly formatted without unescaped quotes or control characters.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.7,  # Balanced creativity and consistency
                max_tokens=3500,  # Increased for longer 500-600 word devotionals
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
            # Clean up the response before parsing
            cleaned_response = ai_response.strip()

            # Remove any surrounding markdown
            if cleaned_response.startswith("```json"):
                cleaned_response = cleaned_response[7:-3].strip()
            elif cleaned_response.startswith("```"):
                cleaned_response = cleaned_response[3:-3].strip()

            # Clean up potential control characters that cause JSON parsing issues
            import re

            # Remove invalid control characters but keep valid ones like \n, \t, \r
            cleaned_response = re.sub(
                r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", cleaned_response
            )

            # Try to fix common JSON issues with unescaped quotes
            def fix_json_quotes(text):
                lines = text.split("\n")
                fixed_lines = []

                for line in lines:
                    # Look for JSON key-value pairs that might have unescaped quotes
                    if any(
                        field in line
                        for field in [
                            '"title":',
                            '"daily_theme":',
                            '"opening_prayer":',
                            '"devotional_text":',
                            '"closing_prayer":',
                            '"action_step":',
                        ]
                    ):
                        # Count quotes to see if there are too many
                        if (
                            line.count('"') > 4
                        ):  # More than the expected key-value pair quotes
                            # Try to fix the line
                            colon_index = line.find(":")
                            if colon_index != -1:
                                key_part = line[: colon_index + 1]
                                value_part = line[colon_index + 1 :].strip()

                                # Handle trailing comma
                                has_comma = value_part.endswith(",")
                                if has_comma:
                                    value_part = value_part[:-1]

                                # If it's a quoted string, fix inner quotes
                                if value_part.startswith('"') and value_part.endswith(
                                    '"'
                                ):
                                    content = value_part[1:-1]  # Remove outer quotes
                                    # Escape any unescaped quotes in the content
                                    content = content.replace(
                                        '\\"', "@@ESCAPED_QUOTE@@"
                                    )  # Temporary placeholder
                                    content = content.replace(
                                        '"', '\\"'
                                    )  # Escape unescaped quotes
                                    content = content.replace(
                                        "@@ESCAPED_QUOTE@@", '\\"'
                                    )  # Restore escaped quotes

                                    line = f'{key_part} "{content}"'
                                    if has_comma:
                                        line += ","

                    fixed_lines.append(line)

                return "\n".join(fixed_lines)

            try:
                cleaned_response = fix_json_quotes(cleaned_response)
            except Exception as fix_error:
                logger.warning(f"JSON quote fixing failed: {fix_error}")

            # Parse JSON response from AI
            devotional_data = json.loads(cleaned_response)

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
            logger.error(f"Raw AI response: {ai_response[:500]}...")

            # Try to extract values using regex as a fallback
            try:
                logger.info("Attempting regex-based parsing as fallback")
                devotional_data = self._parse_with_regex(ai_response)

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

                return structured_devotional

            except Exception as regex_error:
                logger.error(f"Regex parsing also failed: {regex_error}")
                # Return fallback devotional
                return self._create_fallback_devotional(verse_info, date)
        except Exception as e:
            logger.error(f"Failed to structure devotional: {str(e)}")
            raise

    def _parse_with_regex(self, ai_response: str) -> Dict[str, Any]:
        """
        Parse AI response using regex when JSON parsing fails.
        """
        import re

        # Extract values using regex patterns
        def extract_field(field_name, text):
            # Pattern to match "field_name": "value" allowing for quotes in value
            pattern = rf'"{field_name}":\s*"([^"]*(?:\\"[^"]*)*)"'
            match = re.search(pattern, text)
            if match:
                value = match.group(1)
                # Unescape quotes
                value = value.replace('\\"', '"')
                return value
            return ""

        def extract_array_field(field_name, text):
            # Pattern to match "field_name": ["item1", "item2", ...]
            pattern = rf'"{field_name}":\s*\[(.*?)\]'
            match = re.search(pattern, text, re.DOTALL)
            if match:
                array_content = match.group(1)
                # Extract individual items
                item_pattern = r'"([^"]*(?:\\"[^"]*)*)"'
                items = re.findall(item_pattern, array_content)
                # Unescape quotes in items
                return [item.replace('\\"', '"') for item in items]
            return []

        result = {
            "title": extract_field("title", ai_response),
            "daily_theme": extract_field("daily_theme", ai_response),
            "opening_prayer": extract_field("opening_prayer", ai_response),
            "devotional_text": extract_field("devotional_text", ai_response),
            "closing_prayer": extract_field("closing_prayer", ai_response),
            "action_step": extract_field("action_step", ai_response),
            "reflection_questions": extract_array_field(
                "reflection_questions", ai_response
            ),
            "prayer_points": extract_array_field("prayer_points", ai_response),
            "next_suggested_reading": extract_array_field(
                "next_suggested_reading", ai_response
            ),
        }

        # Validate that we got the essential fields
        if not result["title"] or not result["devotional_text"]:
            raise ValueError("Failed to extract essential fields from AI response")

        return result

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
            "devotional_text": f"Today we turn to {verse_reference} for inspiration and guidance, drawing from the profound wisdom that has sustained believers throughout history. God's word provides us with daily strength, wisdom, and hope that transcends our circumstances and speaks directly to the deepest needs of our hearts. As we meditate on this sacred passage, may we find encouragement for our journey and practical wisdom for the challenges we face in our modern world.\n\nThis verse reminds us that faith is not merely an intellectual exercise, but a living, breathing relationship with our Creator who knows our every need. In times of uncertainty, doubt, or struggle, we can return to these timeless truths that have guided countless generations before us. The scriptures offer us a foundation that remains steady when everything else seems to shift around us. They provide perspective that helps us see beyond temporary difficulties to eternal realities.\n\nThe practical application of today's verse extends into every area of our lives - our relationships, our work, our responses to both joy and sorrow. When we allow God's word to truly penetrate our hearts, it transforms not just our thinking but our actions. It gives us courage to love when it's difficult, hope when circumstances seem dark, and wisdom to make decisions that honor God and benefit others. This transformation doesn't happen overnight, but through consistent engagement with scripture and prayer.\n\nLet us remember that God is faithful and His promises are true, proven through millennia of human experience and testified to by countless believers who have found Him trustworthy in every season of life. His word never returns empty but accomplishes the purpose for which He sends it, bringing healing, guidance, and hope to all who receive it with open hearts.",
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
