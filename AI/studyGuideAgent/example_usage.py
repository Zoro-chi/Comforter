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

    # Initialize a test user profile if UserProfileAgent is available
    test_user_id = "study_guide_test_user_001"
    if agent.user_profile_agent:
        try:
            from userProfileAgent.user_profile_agent import (
                UserProfileRequest,
                UserPreferences,
                ProfileOperationType,
                TopicInterest,
                ReadingLevel,
            )

            logger.info(f"Creating test user profile with ID: {test_user_id}")

            # Create sample user preferences
            preferences = UserPreferences(
                preferred_translation="KJV",
                favorite_books=["Psalms", "Romans", "John"],
                topics_of_interest=[
                    TopicInterest.FAITH,
                    TopicInterest.GRACE,
                    TopicInterest.WISDOM,
                ],
                reading_level=ReadingLevel.INTERMEDIATE,
                content_length_preference="long",
                theological_leaning="reformed",
            )

            # Create and execute the request to update preferences
            profile_request = UserProfileRequest(
                operation=ProfileOperationType.UPDATE_PREFERENCES,
                user_id=test_user_id,
                preferences=preferences,
            )

            profile_response = await agent.user_profile_agent.execute(profile_request)

            if profile_response.success:
                logger.info("Successfully created test user profile")
            else:
                logger.error(
                    f"Failed to create test user profile: {profile_response.error}"
                )

        except Exception as e:
            logger.error(f"Error setting up test user profile: {e}")
    else:
        logger.warning("UserProfileAgent not available - skipping user profile setup")

    # --- Example 1: Study Guide for a specific chapter and verses ---
    logger.info("--- Example 1: Study Guide for John 3:16-18 (Beginner, Short) ---")
    request1 = StudyGuideRequest(
        user_id=test_user_id,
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
        user_id=test_user_id,
        topic="The Nature of God's Love",
        preferred_translation="KJV",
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
        user_id=test_user_id,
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
        response4_nl = await agent.execute(nl_request, user_id=test_user_id)
        if response4_nl.success:
            logger.info(
                f"Successfully generated study guide from NL: {response4_nl.title}"
            )
            print_study_guide_details(response4_nl)
        else:
            logger.error(
                f"Failed to generate study guide from NL: {response4_nl.error}"
            )
    except Exception as e:
        logger.error(f"An error occurred during example 4: {e}", exc_info=True)

    # --- Example 5: Using User Profile for personalization ---
    logger.info("--- Example 4: Personalized Study Guide using User Profile ---")
    request4 = StudyGuideRequest(
        user_id=test_user_id,  # Use the test user ID we created earlier
        topic="faith",  # This matches one of the user's topics of interest
        guide_length="medium",  # Note: this will be overridden by user's preference
    )

    # Note: The agent will automatically load and apply user preferences
    # without us needing to specify them here

    try:
        logger.info("Executing personalized study guide request...")
        response4 = await agent.execute(request4)

        if response4.success:
            logger.info(
                f"Successfully generated personalized study guide: {response4.title}"
            )
            logger.info(f"Target audience: {response4.target_audience}")
            logger.info(f"Number of sections: {len(response4.sections)}")
            logger.info(
                f"Main scripture references: {', '.join(response4.scripture_references[:3])}"
            )

            # Check if user preferences were applied
            logger.info("User preferences applied:")
            logger.info(f"  - Translation: {request4.preferred_translation}")
            logger.info(f"  - Guide length: {request4.guide_length}")
            logger.info(f"  - Audience level: {request4.audience_level}")

        else:
            logger.error(
                f"Error generating personalized study guide: {response4.error_message}"
            )
    except Exception as e:
        logger.error(f"Exception during personalized study guide generation: {e}")

    # --- Example 5: Check if reading history was recorded ---
    if agent.user_profile_agent and test_user_id:
        try:
            from userProfileAgent.user_profile_agent import (
                UserProfileRequest,
                ProfileOperationType,
            )

            # Add a delay to ensure the reading history has been recorded
            logger.info("Waiting for reading history to be recorded...")
            await asyncio.sleep(
                5
            )  # Increased wait time to ensure Redis operations complete

            logger.info("--- Example 5: Checking User Reading History ---")

            # Create and execute a request to get reading history
            history_request = UserProfileRequest(
                operation=ProfileOperationType.GET_READING_HISTORY,
                user_id=test_user_id,
                time_range="all",  # Get all history
                limit=10,  # Get up to 10 entries
            )

            history_response = await agent.user_profile_agent.execute(history_request)

            if history_response.success and history_response.reading_history:
                entries = history_response.reading_history.entries
                if entries:
                    logger.info(f"Reading history for {test_user_id}:")
                    for i, entry in enumerate(entries[:5]):  # Show the first 5 entries
                        logger.info(
                            f"  {i+1}. {entry.reference} - Read on {entry.timestamp[:10]}"
                        )

                    # Check if the references from our study guides are in the history
                    all_references = []

                    # Collect references from all responses
                    if (
                        response1
                        and response1.success
                        and response1.scripture_references
                    ):
                        all_references.extend(response1.scripture_references)
                    if (
                        response2
                        and response2.success
                        and response2.scripture_references
                    ):
                        all_references.extend(response2.scripture_references)
                    if (
                        response3
                        and response3.success
                        and response3.scripture_references
                    ):
                        all_references.extend(response3.scripture_references)
                    if (
                        response4
                        and response4.success
                        and response4.scripture_references
                    ):
                        all_references.extend(response4.scripture_references)
                    if (
                        response4_nl
                        and response4_nl.success
                        and response4_nl.scripture_references
                    ):
                        all_references.extend(response4_nl.scripture_references)

                    if all_references:
                        found_refs = []
                        for ref in all_references:
                            for entry in entries:
                                if ref in entry.reference:
                                    found_refs.append(ref)
                                    logger.info(
                                        f"Found study guide reference {ref} in reading history!"
                                    )
                                    break

                        if found_refs:
                            logger.info(
                                f"✅ Study guide usage successfully recorded in user profile! Found {len(found_refs)} of {len(all_references)} references."
                            )
                        else:
                            logger.warning(
                                "⚠️ Study guide references not found in reading history."
                            )
                else:
                    logger.warning("No reading history entries found for the user.")
            else:
                error = history_response.error if history_response else "Unknown error"
                logger.error(f"Failed to retrieve reading history: {error}")

        except Exception as e:
            logger.error(f"Error checking reading history: {e}")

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
