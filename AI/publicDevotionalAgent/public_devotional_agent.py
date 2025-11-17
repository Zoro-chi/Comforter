"""
Public Devotional Agent

Generates daily devotionals for public consumption (all users).
These are broad, inspirational, and accessible to all spiritual maturity levels.
"""

import os
import logging
import json
import time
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

    def generate_public_devotional(
        self, date: datetime = None, max_retries: int = 3
    ) -> Dict[str, Any]:
        """
        Generate a public devotional for the specified date with automatic retry on incomplete generation.

        Args:
            date: Date to generate devotional for (defaults to today)
            max_retries: Maximum number of generation attempts (default 3)

        Returns:
            Dictionary containing the generated devotional
        """
        if date is None:
            date = datetime.now()

        logger.info(f"Generating public devotional for {date.strftime('%Y-%m-%d')}")

        last_error = None

        for attempt in range(1, max_retries + 1):
            try:
                logger.info(f"📝 Generation attempt {attempt}/{max_retries}")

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
                    f"✅ Successfully generated public devotional for {date.strftime('%Y-%m-%d')} on attempt {attempt}"
                )
                return structured_devotional

            except ValueError as e:
                # ValueError is raised for incomplete/invalid devotionals
                last_error = e
                logger.warning(f"⚠️ Attempt {attempt}/{max_retries} failed: {str(e)}")

                if attempt < max_retries:
                    retry_delay = 2 * attempt  # Exponential backoff: 2s, 4s, 6s
                    logger.info(
                        f"🔄 Retrying devotional generation in {retry_delay} seconds..."
                    )
                    time.sleep(retry_delay)
                else:
                    logger.error(
                        f"❌ All {max_retries} attempts failed. Using fallback devotional."
                    )
                    # Return fallback after all retries exhausted
                    verse_info = self.verse_selector.select_verse(date=date)
                    return self._create_fallback_devotional(verse_info, date)

            except Exception as e:
                # Other exceptions (API errors, network issues, etc.)
                last_error = e
                logger.error(
                    f"❌ Attempt {attempt}/{max_retries} encountered error: {str(e)}"
                )

                if attempt < max_retries:
                    retry_delay = 2 * attempt
                    logger.info(f"🔄 Retrying after error in {retry_delay} seconds...")
                    time.sleep(retry_delay)
                else:
                    logger.error(
                        f"❌ Failed to generate public devotional after {max_retries} attempts"
                    )
                    raise

        # This shouldn't be reached, but just in case
        if last_error:
            raise last_error
        raise Exception("Failed to generate devotional for unknown reason")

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
   - IMPORTANT: Each paragraph MUST be separated by TWO newline characters (\\n\\n) for proper formatting
   - IMPORTANT: Structure with clear paragraph breaks for readability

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
        Generate devotional content using AI with increased token limit for completeness.
        """
        try:
            # Use Groq to generate the devotional content
            response = self.client.chat.completions.create(
                model="llama-3.1-8b-instant",  # Use current available model
                messages=[
                    {
                        "role": "system",
                        "content": "You are a compassionate Christian author writing daily devotionals for a broad audience. Write substantial, in-depth content that provides rich spiritual insights. The main devotional text MUST be EXACTLY 400 words divided into 3-4 complete paragraphs. Each paragraph should be 100-150 words. Always respond with COMPLETE valid JSON in the exact format requested. CRITICAL: Do NOT use quotation marks (\") in any of the text content - use apostrophes (') instead. Ensure all JSON strings are properly formatted without unescaped quotes or control characters. ALWAYS complete the ENTIRE JSON structure including the closing_prayer and next_suggested_reading - NEVER truncate or stop mid-sentence.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.7,  # Balanced creativity and consistency
                max_tokens=5000,  # Significantly increased to prevent any truncation
                top_p=0.95,  # Increased for more diverse but complete responses
            )

            content = response.choices[0].message.content.strip()

            # Log response length for debugging
            logger.info(f"📊 AI response length: {len(content)} characters")

            # Check if response seems complete (should have closing brace)
            if not content.endswith("}"):
                logger.warning(
                    f"⚠️ AI response may be incomplete - doesn't end with closing brace"
                )
                logger.debug(f"Response ending: ...{content[-100:]}")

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

            # Log the parsed devotional_text for debugging
            if "devotional_text" in devotional_data:
                text_preview = devotional_data["devotional_text"][:200]
                logger.info(f"📝 Devotional text preview: {text_preview}...")
                logger.info(
                    f"📊 Devotional text word count: {len(devotional_data['devotional_text'].split())} words"
                )
            else:
                logger.error("❌ No devotional_text found in AI response!")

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

            # Validate devotional completeness
            if not self._validate_devotional_completeness(structured_devotional):
                raise ValueError("Devotional is incomplete or truncated")

            # Format devotional text into paragraphs
            structured_devotional["devotional_text"] = self._format_devotional_text(
                structured_devotional["devotional_text"]
            )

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

    def _validate_devotional_completeness(self, devotional: Dict[str, Any]) -> bool:
        """
        Validate that devotional is complete and not truncated.

        Args:
            devotional: The devotional dictionary to validate

        Returns:
            True if devotional is complete, False if truncated or incomplete
        """
        try:
            # Check all required fields are present
            required_fields = [
                "title",
                "daily_theme",
                "opening_prayer",
                "devotional_text",
                "reflection_questions",
                "action_step",
                "prayer_points",
                "closing_prayer",
                "next_suggested_reading",
            ]

            for field in required_fields:
                if field not in devotional or not devotional[field]:
                    logger.error(f"❌ Devotional missing required field: {field}")
                    return False

            # Validate devotional text is substantial (at least 300 words for 400 word target)
            devotional_text = devotional.get("devotional_text", "")
            word_count = len(devotional_text.split())
            if word_count < 350:  # Increased from 300 to be more strict
                logger.error(
                    f"❌ Devotional text too short: {word_count} words (minimum 350)"
                )
                return False

            # Check for minimum number of paragraphs (should have 3-4)
            paragraph_count = devotional_text.count("\n\n") + 1
            if paragraph_count < 3:
                logger.error(
                    f"❌ Devotional has only {paragraph_count} paragraph(s), needs at least 3"
                )
                return False

            # Check each paragraph has substantial content
            paragraphs = [p.strip() for p in devotional_text.split("\n\n") if p.strip()]
            for i, para in enumerate(paragraphs, 1):
                para_words = len(para.split())
                if para_words < 50:  # Each paragraph should be at least 50 words
                    logger.error(
                        f"❌ Paragraph {i} too short: {para_words} words (minimum 50)"
                    )
                    return False

            # Check devotional doesn't end abruptly (should have proper punctuation)
            if not devotional_text.strip().endswith((".", "!", "?")):
                logger.error(
                    "❌ Devotional text appears truncated (no ending punctuation)"
                )
                return False

            # Check for incomplete sentences that suggest truncation
            last_sentence = devotional_text.strip().split(".")[-1]
            if len(last_sentence) > 100:  # Last sentence is too long, might be cut off
                logger.error("❌ Last sentence is unusually long, may be truncated")
                return False

            # Validate closing prayer exists and is complete
            closing_prayer = devotional.get("closing_prayer", "")
            if len(closing_prayer) < 20:
                logger.error("❌ Closing prayer too short or missing")
                return False

            # Validate arrays have minimum content
            if len(devotional.get("reflection_questions", [])) < 2:
                logger.error("❌ Insufficient reflection questions")
                return False

            if len(devotional.get("prayer_points", [])) < 2:
                logger.error("❌ Insufficient prayer points")
                return False

            if len(devotional.get("next_suggested_reading", [])) < 1:
                logger.error("❌ No suggested reading provided")
                return False

            # Check for common truncation patterns
            truncation_patterns = [
                "...",
                "[incomplete]",
                "[truncated]",
                "to be continued",
            ]
            full_text = json.dumps(devotional).lower()
            for pattern in truncation_patterns:
                if pattern in full_text:
                    logger.error(
                        f"❌ Devotional contains truncation pattern: {pattern}"
                    )
                    return False

            logger.info("✅ Devotional completeness validation passed")
            return True

        except Exception as e:
            logger.error(f"❌ Error validating devotional completeness: {e}")
            return False

    def _format_devotional_text(self, text: str) -> str:
        """
        Ensure devotional text is properly formatted with paragraph breaks.

        Args:
            text: The raw devotional text

        Returns:
            Formatted text with proper paragraph breaks
        """
        if not text:
            return text

        # Remove excessive whitespace while preserving intentional breaks
        import re

        # First, normalize line endings
        text = text.replace("\r\n", "\n").replace("\r", "\n")

        # If text already has paragraph breaks (double newlines), clean them up
        if "\n\n" in text:
            # Split by double newlines and clean each paragraph
            paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
            # Rejoin with exactly two newlines
            formatted_text = "\n\n".join(paragraphs)
        else:
            # Text is one block - try to intelligently split into paragraphs
            # Split by single newlines first
            lines = [line.strip() for line in text.split("\n") if line.strip()]

            # Join all lines into one block
            full_text = " ".join(lines)

            # Try to split into sentences
            sentences = re.split(r"(?<=[.!?])\s+", full_text)

            # Group sentences into paragraphs (roughly equal distribution)
            total_sentences = len(sentences)
            if total_sentences >= 8:
                # 4 paragraphs
                paragraphs = [
                    " ".join(sentences[0 : int(total_sentences * 0.25)]),
                    " ".join(
                        sentences[
                            int(total_sentences * 0.25) : int(total_sentences * 0.50)
                        ]
                    ),
                    " ".join(
                        sentences[
                            int(total_sentences * 0.50) : int(total_sentences * 0.75)
                        ]
                    ),
                    " ".join(sentences[int(total_sentences * 0.75) :]),
                ]
            elif total_sentences >= 6:
                # 3 paragraphs
                paragraphs = [
                    " ".join(sentences[0 : int(total_sentences * 0.33)]),
                    " ".join(
                        sentences[
                            int(total_sentences * 0.33) : int(total_sentences * 0.67)
                        ]
                    ),
                    " ".join(sentences[int(total_sentences * 0.67) :]),
                ]
            else:
                # Keep as 2 paragraphs
                mid_point = len(sentences) // 2
                paragraphs = [
                    " ".join(sentences[0:mid_point]),
                    " ".join(sentences[mid_point:]),
                ]

            formatted_text = "\n\n".join(p for p in paragraphs if p.strip())

        # Final cleanup - ensure no triple+ newlines
        while "\n\n\n" in formatted_text:
            formatted_text = formatted_text.replace("\n\n\n", "\n\n")

        logger.info(
            f"✅ Formatted devotional text into {formatted_text.count(chr(10) + chr(10)) + 1} paragraphs"
        )
        return formatted_text.strip()

        return True
