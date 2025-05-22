"""
Example usage of the Scripture Search Agent.

This script demonstrates how to use the ScriptureSearchAgent to perform:
- Basic text searches using PostgreSQL full-text search
- Vector-based semantic searches
- Hybrid searches combining both approaches
- User profile integration for personalization
"""

import asyncio
import json
import os
import sys
import uuid
from dotenv import load_dotenv
from datetime import datetime

# Add the parent directory to the path to correctly import modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the ScriptureSearchAgent (make sure the path is correct)
from scriptureSearchAgent.scripture_agent import (
    ScriptureSearchAgent,
    ScriptureSearchRequest,
)

# Import user profile agent if available
try:
    from userProfileAgent.user_profile_agent import (
        UserProfileAgent,
        UserProfileRequest,
        ProfileOperationType,
        UserPreferences,
    )

    USER_PROFILE_AGENT_AVAILABLE = True
except ImportError:
    USER_PROFILE_AGENT_AVAILABLE = False
    print(
        "UserProfileAgent not available. Will run search examples without personalization."
    )

# Load environment variables
load_dotenv()


# Pretty print function for response outputs
def print_response(response):
    """Format and print a search response."""
    if not response.success:
        print(f"\n--- Search Error ---")
        print(f"Error: {response.error}")
        return

    print(f"\n--- Search Results ---")
    print(f"Query: '{response.original_query}'")
    print(f"Search type: {response.search_type}")
    print(f"Total results: {response.total_results}")

    print(f"\nTop results:")
    for i, verse in enumerate(response.verses[:5], 1):
        print(
            f"{i}. {verse.reference} - {verse.text[:100]}..."
            + (f" (Rank: {verse.rank:.4f})" if verse.rank else "")
            + (f" (Similarity: {verse.similarity:.4f})" if verse.similarity else "")
        )

    if len(response.verses) > 5:
        print(f"...and {len(response.verses) - 5} more results")


async def run_examples():
    """Run several example searches using the Scripture Search Agent."""

    # Initialize the agent with configuration
    config = {
        "embedding_model": "all-MiniLM-L6-v2",  # You can change this to another model if needed
        # Use required environment variables for database config
        "db_config": {
            "host": os.environ["PG_HOST"],
            "port": os.environ["PG_PORT"],
            "user": os.environ["PG_USER"],
            "password": os.environ["PG_PASSWORD"],
            "database": os.environ["PG_DATABASE"],
        },
        # Specify which Bible translation to use (KJV, ASV, or BSB)
        "preferred_version": os.environ.get("BIBLE_VERSION", "KJV"),
        # Disable rate limiting for our tests
        "disable_rate_limiting": True,
    }

    try:
        # Create the agent and use it as an async context manager
        async with ScriptureSearchAgent(config) as agent:
            # Example 1: Text search with specific reference
            print("\n\nEXAMPLE 1: Text search with specific reference")
            request1 = ScriptureSearchRequest(query="John 3:16")
            response1 = await agent.execute(request1)
            print_response(response1)

            # Example 2: Simple keyword search
            print("\n\nEXAMPLE 2: Simple keyword search")
            request2 = ScriptureSearchRequest(query="love one another")
            response2 = await agent.execute(request2)
            print_response(response2)

            # Example 3: Search for a concept (semantic/keyword search)
            print("\n\nEXAMPLE 3: Search for a concept")
            request3 = ScriptureSearchRequest(
                query="caring for others and helping the poor"
            )
            response3 = await agent.execute(request3)
            print_response(response3)

            # Example 4: Search within a specific book
            print("\n\nEXAMPLE 4: Search within a specific book")
            request4 = ScriptureSearchRequest(query="faith Romans")
            response4 = await agent.execute(request4)
            print_response(response4)

            # Example 5: Hybrid search combining text and semantic search
            print("\n\nEXAMPLE 5: Hybrid search combining text and semantic search")
            request5 = ScriptureSearchRequest(query="promises of God about protection")
            response5 = await agent.execute(request5)
            print_response(response5)

            # Example 6: Search with specific translation
            print("\n\nEXAMPLE 6: Search with specific translation (BSB)")
            request6 = ScriptureSearchRequest(query="In the beginning God created")
            # Set the translation preference in the user_preferences
            request6.user_preferences["translation"] = "BSB"
            response6 = await agent.execute(request6)
            print_response(response6)

            # Example 7: Compare translations
            print("\n\nEXAMPLE 7: Compare translations for Psalm 23:1")
            for translation in ["KJV", "ASV", "BSB"]:
                print(f"Searching {translation}...", end=" ", flush=True)
                request = ScriptureSearchRequest(query="Psalm 23:1")
                request.user_preferences["translation"] = translation
                response = await agent.execute(request)
                if response.success and response.verses:
                    verse = response.verses[0]
                    print(f"Found: {verse.reference} - {verse.text}")
                else:
                    print(f"Not available")

            # Example 8: Content search
            print("\n\nEXAMPLE 8: Content search for comfort in difficult times")
            request8 = ScriptureSearchRequest(query="comfort in difficult times")
            response8 = await agent.execute(request8)
            print_response(response8)

            # Examples with UserProfileAgent integration (if available)
            if USER_PROFILE_AGENT_AVAILABLE:
                print("\n\nEXAMPLES WITH USER PROFILE INTEGRATION")

                # Create a test user ID
                test_user_id = f"test-user-{uuid.uuid4()}"
                print(f"Creating test user profile with ID: {test_user_id}")

                # Initialize the UserProfileAgent
                user_profile_agent = UserProfileAgent()

                # Set up user preferences
                preferences = UserPreferences(
                    preferred_translation="NIV",
                    favorite_books=["Psalms", "John", "Romans"],
                    reading_level="intermediate",
                    theme_preferences=["comfort", "faith", "hope"],
                )

                # Create and execute the profile setup request
                setup_request = UserProfileRequest(
                    operation=ProfileOperationType.UPDATE_PREFERENCES,
                    user_id=test_user_id,
                    preferences=preferences,
                )

                setup_response = await user_profile_agent.execute(setup_request)
                if setup_response.success:
                    print("Successfully created test user profile")
                else:
                    print(f"Failed to create user profile: {setup_response.error}")

                # Example 9: Search with personalized preferences
                print("\n\nEXAMPLE 9: Search with personalized preferences")
                request9 = ScriptureSearchRequest(query="faith", user_id=test_user_id)
                response9 = await agent.execute(request9)
                print_response(response9)

                # Example 10: Check if reading was recorded
                print("\n\nEXAMPLE 10: Check reading history after search")
                history_request = UserProfileRequest(
                    operation=ProfileOperationType.GET_READING_HISTORY,
                    user_id=test_user_id,
                )
                history_response = await user_profile_agent.execute(history_request)

                if history_response.success and history_response.reading_history:
                    print("Reading history recorded:")
                    for entry in history_response.reading_history.entries:
                        print(f"- {entry.reference} (read at: {entry.timestamp})")
                else:
                    print("No reading history found or error retrieving it")

                # Clean up the user profile agent
                await user_profile_agent.cleanup()

    except Exception as e:
        print(f"Error running examples: {str(e)}")


if __name__ == "__main__":
    print("Starting Scripture Search Agent Example...")
    print("Make sure your database is running and environment variables are set.")
    print("See the README.md for configuration details.\n")

    try:
        # Run the async examples
        asyncio.run(run_examples())
    except ConnectionRefusedError:
        print("\n\nERROR: Could not connect to the database.")
        print("Make sure your PostgreSQL database is running.")
        print(
            "You can set the following environment variables to configure the connection:"
        )
        print("  - PG_HOST (default: 'localhost')")
        print("  - PG_PORT (default: '5432')")
        print("  - PG_USER (default: 'postgres')")
        print("  - PG_PASSWORD")
        print("  - PG_DATABASE (default: 'comforter')")
    except ModuleNotFoundError as e:
        print(f"\n\nERROR: Missing required module: {str(e)}")
        print("Make sure to install all required dependencies:")
        print("  pip install -r ../requirements.txt")
    except Exception as e:
        print(f"\n\nERROR: {str(e)}")
        print("Check your configuration and try again.")
