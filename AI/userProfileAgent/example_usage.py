"""
Example usage of the UserProfileAgent.

This script demonstrates how to use the UserProfileAgent to manage user preferences,
reading history, and generate personalized recommendations.

Reading metrics explained:
- Reading Duration: Tracked in seconds (duration_seconds). In a real application,
  this would be measured by timing how long a user interacts with a scripture passage.

- Engagement Level: A 1-5 rating indicating how engaged the user was with the content.
  In a real application, this could be derived from user interactions (highlights,
  notes, bookmarks) or through explicit user feedback.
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
from userProfileAgent import (
    UserProfileAgent,
    UserProfileRequest,
    UserPreferences,
    ReadingEntry,
    ProfileOperationType,
    TopicInterest,
    ReadingLevel,
)

# Load environment variables
load_dotenv()


async def create_and_update_profile():
    """
    Create a new user profile and update preferences.
    """
    print("\n=== CREATING AND UPDATING USER PROFILE ===\n")

    # Initialize the agent
    agent = UserProfileAgent()

    try:
        # Create a user ID for this example
        user_id = "example_user_123"

        # Define initial preferences
        preferences = UserPreferences(
            preferred_translation="KJV",
            favorite_books=["John", "Psalms", "Romans"],
            topics_of_interest=[TopicInterest.FAITH, TopicInterest.HOPE],
            reading_level=ReadingLevel.INTERMEDIATE,
            content_length_preference="medium",
            devotional_frequency="daily",
        )

        # Create request to update preferences
        request = UserProfileRequest(
            operation=ProfileOperationType.UPDATE_PREFERENCES,
            user_id=user_id,
            preferences=preferences,
        )

        # Execute the request and print the response
        response = await agent.execute(request)

        if response.success:
            print(f"Created profile for user: {user_id}")
            print("Preferences set:")
            print(
                f"  Preferred translation: {response.preferences.preferred_translation}"
            )
            print(f"  Favorite books: {', '.join(response.preferences.favorite_books)}")
            print(
                f"  Topics of interest: {', '.join([t for t in response.preferences.topics_of_interest])}"
            )
            print(f"  Reading level: {response.preferences.reading_level}")
        else:
            print("Error creating profile:", response.error)

        # Now update some preferences
        updated_preferences = UserPreferences(
            preferred_translation="KJV",  # Change translation preference
            topics_of_interest=[
                TopicInterest.FAITH,
                TopicInterest.HOPE,
                TopicInterest.LOVE,
            ],  # Add a topic
            accessibility_settings={
                "fontSize": "large",
                "highContrast": True,
            },  # Add accessibility settings
        )

        # Create request to update preferences
        update_request = UserProfileRequest(
            operation=ProfileOperationType.UPDATE_PREFERENCES,
            user_id=user_id,
            preferences=updated_preferences,
        )

        # Execute the request and print the response
        update_response = await agent.execute(update_request)

        if update_response.success:
            print("\nUpdated preferences:")
            print(
                f"  Preferred translation: {update_response.preferences.preferred_translation}"
            )
            print(
                f"  Topics of interest: {', '.join([t for t in update_response.preferences.topics_of_interest])}"
            )
            print(
                f"  Accessibility settings: {update_response.preferences.accessibility_settings}"
            )
        else:
            print("Error updating preferences:", update_response.error)

    finally:
        # Clean up resources
        await agent.cleanup()


async def record_reading_history(clear_history=False):
    """
    Record reading history entries for a user.

    Args:
        clear_history: If True, clear existing history before adding new entries
    """
    print("\n=== RECORDING READING HISTORY ===\n")

    # Initialize the agent
    agent = UserProfileAgent()

    try:
        # Create a user ID for this example
        user_id = "example_user_123"

        # Check if we need to clear history first (for demo purposes)
        if clear_history:
            print("Clearing existing reading history...")
            # We'll use direct Redis access to clear the history
            # In a real app, we would add a dedicated method for this
            history_key = f"user:{user_id}:reading_history"
            agent.history_cache.delete(history_key)

            # Also clear stats
            stats_key = f"user:{user_id}:reading_stats"
            agent.profile_cache.delete(stats_key)

        # Create some reading entries
        entries = [
            ReadingEntry(
                timestamp=datetime.now().isoformat(),
                reference="John 3:16",
                duration_seconds=120,
                completed=True,
                engagement_level=5,
            ),
            ReadingEntry(
                timestamp=datetime.now().isoformat(),
                reference="Psalms 23:1-6",
                duration_seconds=180,
                completed=True,
                engagement_level=4,
            ),
            ReadingEntry(
                timestamp=datetime.now().isoformat(),
                reference="Romans 8:28",
                duration_seconds=60,
                completed=True,
                engagement_level=5,
            ),
        ]

        # Record each entry
        for entry in entries:
            request = UserProfileRequest(
                operation=ProfileOperationType.RECORD_READING,
                user_id=user_id,
                reading_entry=entry,
            )

            response = await agent.execute(request)

            if response.success:
                print(f"Recorded reading of {entry.reference}")
            else:
                print(f"Error recording reading: {response.error}")

        # Now retrieve the reading history
        history_request = UserProfileRequest(
            operation=ProfileOperationType.GET_READING_HISTORY,
            user_id=user_id,
            time_range="all",
            limit=10,
        )

        history_response = await agent.execute(history_request)

        if history_response.success:
            print("\nReading History:")
            for entry in history_response.reading_history.entries:
                print(
                    f"  {entry.reference}: {entry.duration_seconds}s (Engagement: {entry.engagement_level}/5)"
                )
        else:
            print("Error retrieving reading history:", history_response.error)

    finally:
        # Clean up resources
        await agent.cleanup()


async def get_recommendations_and_stats():
    """
    Get personalized recommendations and user statistics.
    """
    print("\n=== GETTING RECOMMENDATIONS AND STATS ===\n")

    # Initialize the agent
    agent = UserProfileAgent()

    try:
        # Use the same user ID from previous examples
        user_id = "example_user_123"

        # Request recommendations
        rec_request = UserProfileRequest(
            operation=ProfileOperationType.GET_RECOMMENDATIONS, user_id=user_id
        )

        rec_response = await agent.execute(rec_request)

        if rec_response.success:
            print("Personalized Recommendations:")

            if "recommended_books" in rec_response.recommendations:
                print("\nRecommended Books:")
                for book in rec_response.recommendations["recommended_books"]:
                    print(f"  - {book}")

            if "recommended_topics" in rec_response.recommendations:
                print("\nRecommended Topics:")
                for topic in rec_response.recommendations["recommended_topics"]:
                    print(f"  - {topic}")

            if "daily_verses" in rec_response.recommendations:
                print("\nDaily Verse Recommendations:")
                for verse in rec_response.recommendations["daily_verses"]:
                    print(f"  - {verse}")
        else:
            print("Error getting recommendations:", rec_response.error)

        # Request user statistics
        stats_request = UserProfileRequest(
            operation=ProfileOperationType.GET_STATS, user_id=user_id
        )

        stats_response = await agent.execute(stats_request)

        if stats_response.success:
            print("\nUser Statistics:")
            print(f"  Total readings: {stats_response.stats.get('total_readings', 0)}")
            print(f"  Books read: {stats_response.stats.get('books_read', 0)}")
            print(f"  Chapters read: {stats_response.stats.get('chapters_read', 0)}")
            print(
                f"  Reading streak: {stats_response.stats.get('reading_streak', 0)} days"
            )

            if "most_read_books" in stats_response.stats:
                print("\n  Most Read Books:")
                for book, count in stats_response.stats["most_read_books"].items():
                    print(f"    - {book}: {count} times")
        else:
            print("Error getting statistics:", stats_response.error)

    finally:
        # Clean up resources
        await agent.cleanup()


async def get_complete_profile():
    """
    Retrieve a complete user profile.
    """
    print("\n=== RETRIEVING COMPLETE USER PROFILE ===\n")

    # Initialize the agent
    agent = UserProfileAgent()

    try:
        # Use the same user ID from previous examples
        user_id = "example_user_123"

        # Request complete profile
        profile_request = UserProfileRequest(
            operation=ProfileOperationType.GET_PROFILE, user_id=user_id
        )

        profile_response = await agent.execute(profile_request)

        if profile_response.success:
            print(f"Complete Profile for User {user_id}:")

            print("\nPreferences:")
            print(
                f"  Preferred translation: {profile_response.preferences.preferred_translation}"
            )
            print(
                f"  Favorite books: {', '.join(profile_response.preferences.favorite_books)}"
            )
            print(
                f"  Topics of interest: {', '.join([t for t in profile_response.preferences.topics_of_interest])}"
            )
            print(f"  Reading level: {profile_response.preferences.reading_level}")

            if (
                profile_response.reading_history
                and profile_response.reading_history.entries
            ):
                print("\nRecent Reading Activity:")
                for entry in profile_response.reading_history.entries[
                    :3
                ]:  # Show 3 most recent
                    print(f"  {entry.reference}")

            if profile_response.stats:
                print("\nProfile Statistics:")
                print(
                    f"  Reading streak: {profile_response.stats.get('reading_streak', 0)} days"
                )
                if "most_read_books" in profile_response.stats:
                    top_book = next(
                        iter(profile_response.stats["most_read_books"].items()), None
                    )
                    if top_book:
                        print(f"  Most read book: {top_book[0]} ({top_book[1]} times)")
        else:
            print("Error retrieving profile:", profile_response.error)
    finally:
        # Clean up resources
        await agent.cleanup()


async def run_examples():
    """Run all example scenarios."""
    await create_and_update_profile()
    # Clear history to prevent duplication when running multiple times
    await record_reading_history(clear_history=True)
    await get_recommendations_and_stats()
    await get_complete_profile()


if __name__ == "__main__":
    asyncio.run(run_examples())
