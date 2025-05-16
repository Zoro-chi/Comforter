"""
Example usage of the Scripture Search Agent.

This script demonstrates how to use the ScriptureSearchAgent to perform:
- Basic text searches using PostgreSQL full-text search
- Vector-based semantic searches
- Hybrid searches combining both approaches
"""

import asyncio
import json
import os
import sys
from dotenv import load_dotenv

# Add the parent directory to the path to correctly import modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the ScriptureSearchAgent (make sure the path is correct)
from scriptureSearchAgent.scripture_agent import (
    ScriptureSearchAgent,
    ScriptureSearchRequest,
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
