"""
Example usage of the PrayerAssistantAgent.

This script demonstrates how to use the PrayerAssistantAgent to generate
personalized prayers for different situations and prayer types.
"""

import asyncio
import sys
import os
import json
from datetime import datetime
from dotenv import load_dotenv

# Add parent directory to path so we can import our modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the agent
from prayerAssistantAgent import PrayerAssistantAgent, PrayerRequest, PrayerPreferences

# Import user profile agent if available
try:
    from userProfileAgent.user_profile_agent import (
        UserProfileAgent,
        UserProfileRequest,
        UserPreferences,
        ProfileOperationType,
        ReadingLevel,
        TopicInterest,
    )

    USER_PROFILE_AGENT_AVAILABLE = True
except ImportError:
    USER_PROFILE_AGENT_AVAILABLE = False

# Load environment variables
load_dotenv()


async def generate_gratitude_prayer():
    """
    Generate a prayer of gratitude.
    """
    print("\n=== GENERATING GRATITUDE PRAYER ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # Create a gratitude prayer request
        request = PrayerRequest(
            type="gratitude",
            topics=["health recovery", "family support"],
            context="After a difficult illness, I've experienced healing and my family has been very supportive.",
            preferences=PrayerPreferences(
                style="conversational", length="medium", include_scripture=True
            ),
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        if response.title:
            print(f"Title: {response.title}\n")
        print(response.prayer_text)
        print("\nScripture References:")
        for ref in response.scripture_references:
            print(f"- {ref}")
    else:
        print(f"Error: {response.error}")


async def generate_intercessory_prayer():
    """
    Generate an intercessory prayer for someone else.
    """
    print("\n=== GENERATING INTERCESSORY PRAYER ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # Create an intercessory prayer request
        request = PrayerRequest(
            type="intercession",
            topics=["healing", "comfort", "peace"],
            context="My friend is going through a difficult medical treatment and needs spiritual support.",
            preferences=PrayerPreferences(
                style="formal", length="medium", include_scripture=True
            ),
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        if response.title:
            print(f"Title: {response.title}\n")
        print(response.prayer_text)
        print("\nScripture References:")
        for ref in response.scripture_references:
            print(f"- {ref}")
    else:
        print(f"Error: {response.error}")


async def generate_guidance_prayer():
    """
    Generate a prayer for guidance.
    """
    print("\n=== GENERATING GUIDANCE PRAYER ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # Create a guidance prayer request
        request = PrayerRequest(
            type="guidance",
            topics=["decision making", "career change"],
            context="I'm considering changing my career path and need wisdom to make the right decision.",
            preferences=PrayerPreferences(
                style="contemplative", length="short", include_scripture=True
            ),
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        if response.title:
            print(f"Title: {response.title}\n")
        print(response.prayer_text)
        print("\nScripture References:")
        for ref in response.scripture_references:
            print(f"- {ref}")
    else:
        print(f"Error: {response.error}")


async def generate_confession_prayer():
    """
    Generate a confession prayer.
    """
    print("\n=== GENERATING CONFESSION PRAYER ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # Create a confession prayer request
        request = PrayerRequest(
            type="confession",
            topics=["unforgiveness", "pride"],
            context="I've been harboring resentment towards someone who hurt me and struggling with pride.",
            preferences=PrayerPreferences(
                style="reflective", length="medium", include_scripture=True
            ),
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        if response.title:
            print(f"Title: {response.title}\n")
        print(response.prayer_text)
        print("\nScripture References:")
        for ref in response.scripture_references:
            print(f"- {ref}")
    else:
        print(f"Error: {response.error}")


async def generate_from_natural_language():
    """
    Generate a prayer from a natural language request.

    This demonstrates how to use the parse_natural_language_request method
    to convert free-form text into a structured prayer request.
    """
    print("\n=== GENERATING PRAYER FROM NATURAL LANGUAGE REQUEST ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # Example natural language prayer requests
        natural_language_requests = [
            "I'm feeling really thankful for my new job and would like to express my gratitude to God.",
            "Please pray for my sister who's going through chemo treatments right now.",
            "I need guidance about whether I should move to a new city for work.",
            "I've been struggling with anger issues and need to ask for forgiveness.",
        ]

        for i, query in enumerate(natural_language_requests):
            print(f"\nNatural Language Request #{i+1}:")
            print(f'"{query}"\n')

            # Parse the natural language request
            request = await agent.parse_natural_language_request(query)

            print(f"Detected Prayer Type: {request.type}")
            print(f"Extracted Topics: {', '.join(request.topics)}")

            # Execute the request and print the response
            response = await agent.execute(request)

            if response.success:
                if response.title:
                    print(f"Title: {response.title}\n")
                print(response.prayer_text)
                print("\nScripture References:")
                for ref in response.scripture_references:
                    print(f"- {ref}")
            else:
                print(f"Error: {response.error}")

            print("\n" + "-" * 70)
    finally:
        # Clean up resources
        await agent.cleanup()


async def generate_direct_from_string():
    """
    Generate a prayer directly from a string input.

    This demonstrates how to use the agent.execute() method with
    a string input instead of a structured request object.
    """
    print("\n=== GENERATING PRAYER DIRECTLY FROM STRING INPUT ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # Example string prayer request
        prayer_request_string = "Lord, I need your strength to overcome my anxiety about my upcoming job interview."

        print(f"String Request:")
        print(f'"{prayer_request_string}"\n')

        # Execute the string request directly
        response = await agent.execute(prayer_request_string)

        if response.success:
            print(f"Prayer Type: {response.prayer_type}")
            if response.title:
                print(f"Title: {response.title}\n")
            print(response.prayer_text)
            print("\nScripture References:")
            for ref in response.scripture_references:
                print(f"- {ref}")
        else:
            print(f"Error: {response.error}")
    finally:
        # Clean up resources
        await agent.cleanup()


async def generate_personalized_prayer():
    """
    Generate a prayer using a user profile for personalization.

    This demonstrates how user preferences from the UserProfileAgent
    can be used to personalize prayer generation.
    """
    print("\n=== GENERATING PERSONALIZED PRAYER USING USER PROFILE ===\n")

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # First, set up a test user profile if UserProfileAgent is available
        test_user_id = "prayer_test_user_001"

        if agent.user_profile_agent:
            try:
                from userProfileAgent.user_profile_agent import (
                    UserProfileRequest,
                    UserPreferences,
                    ProfileOperationType,
                )

                print(f"Creating test user profile with ID: {test_user_id}")

                # Create sample user preferences
                preferences = UserPreferences(
                    preferred_translation="KJV",
                    language="english",
                    content_length_preference="long",
                )

                # Create and execute the request to update preferences
                profile_request = UserProfileRequest(
                    operation=ProfileOperationType.UPDATE_PREFERENCES,
                    user_id=test_user_id,
                    preferences=preferences,
                )

                profile_response = await agent.user_profile_agent.execute(
                    profile_request
                )

                if profile_response.success:
                    print("Successfully created test user profile")
                else:
                    print(
                        f"Failed to create test user profile: {profile_response.error}"
                    )

                # Now generate a prayer using the user's preferences
                print("\nGenerating prayer with user preferences...")
                request = PrayerRequest(
                    user_id=test_user_id,  # Use the test user ID
                    type="gratitude",
                    topics=["faith journey", "spiritual growth"],
                    context="I've been growing in my faith and want to express gratitude.",
                    # Note: We're not specifying preferences here,
                    # so the agent will use the user's preferences
                )

                # Execute the request
                response = await agent.execute(request)

                if response.success:
                    if response.title:
                        print(f"Title: {response.title}\n")
                    print(response.prayer_text)
                    print("\nScripture References:")
                    for ref in response.scripture_references:
                        print(f"- {ref}")

                    # Now check if the prayer was recorded in the user's history
                    print("\nChecking reading history...\n")
                    await asyncio.sleep(2)  # Wait for history to be recorded

                    history_request = UserProfileRequest(
                        operation=ProfileOperationType.GET_READING_HISTORY,
                        user_id=test_user_id,
                        time_range="all",
                        limit=5,
                    )

                    history_response = await agent.user_profile_agent.execute(
                        history_request
                    )

                    if history_response.success and history_response.reading_history:
                        entries = history_response.reading_history.entries
                        if entries:
                            print(f"Reading history for {test_user_id}:")
                            for i, entry in enumerate(entries):
                                print(
                                    f"  {i+1}. {entry.reference} - Read on {entry.timestamp[:10]}"
                                )

                            print(
                                "\n✅ Prayer usage successfully recorded in user profile!"
                            )
                        else:
                            print("No reading history entries found for the user.")
                    else:
                        error = (
                            history_response.error
                            if history_response
                            else "Unknown error"
                        )
                        print(f"Failed to retrieve reading history: {error}")
                else:
                    print(f"Error: {response.error}")
            except Exception as e:
                print(f"Error setting up test user profile: {e}")
        else:
            print("UserProfileAgent not available - skipping user profile demo")

    finally:
        # Clean up resources
        await agent.cleanup()


async def generate_personalized_prayer_with_user_profile():
    """
    Generate a personalized prayer based on user profile preferences.

    This demonstrates the integration of UserProfileAgent with PrayerAssistantAgent
    to deliver personalized prayer content based on user preferences.
    """
    if not USER_PROFILE_AGENT_AVAILABLE:
        print("\n=== USER PROFILE AGENT NOT AVAILABLE ===")
        print("Skipping personalized prayer example.")
        return

    print("\n=== GENERATING PERSONALIZED PRAYER WITH USER PROFILE ===\n")

    # Create a test user ID
    test_user_id = "prayer_test_user_001"

    # Initialize the agent
    agent = PrayerAssistantAgent()

    try:
        # First, set up the user profile with preferences
        print("Setting up user profile with preferences...")

        # Create user preferences
        preferences = UserPreferences(
            preferred_translation="NIV",
            favorite_books=["Psalms", "John", "Romans"],
            topics_of_interest=[
                TopicInterest.FAITH,
                TopicInterest.HOPE,
                TopicInterest.PEACE,
            ],
            reading_level=ReadingLevel.INTERMEDIATE,
            content_length_preference="short",  # This will affect the prayer length
            theological_leaning="evangelical",
        )

        # Create and execute the request to update preferences
        profile_request = UserProfileRequest(
            operation=ProfileOperationType.UPDATE_PREFERENCES,
            user_id=test_user_id,
            preferences=preferences,
        )

        profile_response = await agent.user_profile_agent.execute(profile_request)

        if profile_response.success:
            print("Successfully created test user profile")
        else:
            print(f"Failed to create test user profile: {profile_response.error}")
            return

        print("\nGenerating personalized prayer for user...")

        # Create prayer request with the user ID, but minimal preferences
        # (we'll let the system use the user's stored preferences)
        request = PrayerRequest(
            type="guidance",
            topics=["career decision", "God's will"],
            context="I'm considering a job offer that would require moving to another state.",
            user_id=test_user_id,
            # Note: We're not setting preferences here, so the agent will use the user's stored preferences
        )

        # Execute the prayer request
        response = await agent.execute(request)

        if response.success:
            print(f"Prayer Type: {response.prayer_type}")
            if response.title:
                print(f"Title: {response.title}\n")
            print(response.prayer_text)
            print("\nScripture References:")
            for ref in response.scripture_references:
                print(f"- {ref}")

            # Now check if the prayer usage was recorded in the reading history
            print("\nChecking user reading history for prayer usage record...")

            # Wait a moment for the reading history to be recorded
            await asyncio.sleep(1)

            # Get the user's reading history
            history_request = UserProfileRequest(
                operation=ProfileOperationType.GET_READING_HISTORY,
                user_id=test_user_id,
                time_range="all",
                limit=5,
            )

            history_response = await agent.user_profile_agent.execute(history_request)

            if history_response.success and history_response.reading_history:
                entries = history_response.reading_history.entries
                if entries:
                    print("Reading history entries found:")
                    for i, entry in enumerate(entries):
                        print(
                            f"  {i+1}. {entry.reference} - Read on {entry.timestamp[:10]}"
                        )

                    # Check if our prayer is in the reading history
                    found = any(
                        "Prayer: Guidance" in entry.reference for entry in entries
                    )
                    if found:
                        print(
                            "\n✅ Prayer usage successfully recorded in user profile!"
                        )
                    else:
                        print("\n⚠️ Prayer usage not found in reading history.")
                else:
                    print("No reading history entries found.")
            else:
                print(
                    f"Failed to retrieve reading history: {history_response.error if history_response else 'Unknown error'}"
                )
        else:
            print(f"Error: {response.error}")
    finally:
        # Clean up resources
        await agent.cleanup()


async def main():
    """Run all examples."""
    # Uncomment the examples you want to run
    await generate_gratitude_prayer()
    await generate_intercessory_prayer()
    await generate_guidance_prayer()
    await generate_confession_prayer()
    await generate_from_natural_language()
    await generate_direct_from_string()
    await generate_personalized_prayer()  # Added new example with user profile integration
    await generate_personalized_prayer_with_user_profile()  # Added new example with user profile integration


if __name__ == "__main__":
    asyncio.run(main())
