import asyncio
import os
import sys
import logging

# Add the parent directory to sys.path to allow imports from the AI directory
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from studyGuideAgent.study_guide_agent import (
    StudyGuideAgent,
    StudyGuideRequest,
    StudyGuideResponse,
)

# Configure basic logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


async def run_example():
    """Runs example usage scenarios for the StudyGuideAgent."""
    logger.info("Initializing StudyGuideAgent for example usage...")

    # Load .env file from the AI directory to ensure API keys are available
    dotenv_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"
    )
    from dotenv import load_dotenv

    if os.path.exists(dotenv_path):
        load_dotenv(dotenv_path=dotenv_path)
        logger.info(f"Loaded environment variables from {dotenv_path}")
    else:
        logger.warning(
            f".env file not found at {dotenv_path}. Ensure GROQ_API_KEY is set in your environment."
        )

    agent = StudyGuideAgent()

    # --- Example 1: Study Guide for a specific chapter and verses ---
    logger.info("--- Example 1: Study Guide for John 3:16-18 (Beginner, Short) ---")
    request1 = StudyGuideRequest(
        user_id="example_user_001",
        book="John",
        chapter=3,
        verses="16-18",
        preferred_translation="NIV",
        audience_level="beginner",
        guide_length="short",
        include_historical_context=True,
        include_key_themes=True,
        include_reflection_questions=True,
        include_application_points=True,
    )
    try:
        response1 = await agent.execute(request1)
        if response1.success:
            logger.info(f"Successfully generated study guide: {response1.title}")
            # print_study_guide_details(response1) # You can add a helper to print details
        else:
            logger.error(f"Failed to generate study guide: {response1.error}")
    except Exception as e:
        logger.error(f"An error occurred during example 1: {e}", exc_info=True)

    await asyncio.sleep(1)  # Small delay if using external APIs

    # --- Example 2: Study Guide for a topic ---
    logger.info("--- Example 2: Study Guide on 'Love' (Intermediate, Medium) ---")
    request2 = StudyGuideRequest(
        user_id="example_user_002",
        topic="The Nature of God's Love",
        preferred_translation="ESV",
        audience_level="intermediate",
        guide_length="medium",
        include_historical_context=True,
        include_key_themes=True,
        include_reflection_questions=True,
        include_application_points=True,
    )
    try:
        response2 = await agent.execute(request2)
        if response2.success:
            logger.info(f"Successfully generated study guide: {response2.title}")
            print_study_guide_details(response2)
        else:
            logger.error(f"Failed to generate study guide: {response2.error}")
    except Exception as e:
        logger.error(f"An error occurred during example 2: {e}", exc_info=True)

    await asyncio.sleep(1)

    # --- Example 3: Study Guide for an entire book (Advanced, Long) ---
    # Note: Generating a guide for an entire book can be very extensive and might hit token limits
    # It's often better to break it down or focus on specific themes within the book.
    # This example is more to show the capability.
    logger.info(
        "--- Example 3: Study Guide for the Book of Philippians (Advanced, Long) ---"
    )
    request3 = StudyGuideRequest(
        user_id="example_user_003",
        book="Philippians",
        preferred_translation="KJV",
        audience_level="advanced",
        guide_length="long",  # Be mindful of LLM token limits for "long" guides on whole books
        theme="Joy in Christ amidst suffering",
        include_historical_context=True,
        include_key_themes=True,
        include_reflection_questions=True,
        include_application_points=True,
    )
    try:
        response3 = await agent.execute(request3)
        if response3.success:
            logger.info(f"Successfully generated study guide: {response3.title}")
            print_study_guide_details(response3)
        else:
            logger.error(f"Failed to generate study guide: {response3.error}")
    except Exception as e:
        logger.error(f"An error occurred during example 3: {e}", exc_info=True)

    # --- Example 4: Natural Language String Input ---
    logger.info("--- Example 4: Natural Language Input ---")
    nl_request = "Create a study guide about forgiveness, focusing on the parable of the Prodigal Son, for a youth group."
    try:
        response4 = await agent.execute(nl_request, user_id="example_user_004")
        if response4.success:
            logger.info(
                f"Successfully generated study guide from NL: {response4.title}"
            )
            print_study_guide_details(response4)
        else:
            logger.error(f"Failed to generate study guide from NL: {response4.error}")
    except Exception as e:
        logger.error(f"An error occurred during example 4: {e}", exc_info=True)

    # Cleanup resources
    await agent.cleanup()
    logger.info("StudyGuideAgent example usage finished.")


def print_study_guide_details(response: StudyGuideResponse):
    """Helper function to print details of a study guide response."""
    print(f"  Title: {response.title}")
    print(f"  Introduction: {response.introduction[:100]}...")  # Print snippet
    if response.scripture_references:
        print(f"  Scriptures: {', '.join(response.scripture_references)}")
    if response.key_themes:
        print(f"  Key Themes: {', '.join(response.key_themes)}")
    # Add more fields as needed
    print("-" * 20)


if __name__ == "__main__":

    asyncio.run(run_example())
