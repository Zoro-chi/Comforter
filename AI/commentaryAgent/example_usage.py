"""
Example demonstrating how to use the CommentaryAgent.

This script shows how to instantiate and use the CommentaryAgent
for generating verse commentary with automatic detection of various verse reference formats:
- Single verse references (e.g., "John 3:16")
- Verse ranges (e.g., "Genesis 1:1-3")
- Multiple verse references (e.g., "John 3:16, Romans 8:28")
- Chapter references (e.g., "Psalm 23")
"""

import asyncio
import os
import json
import sys
import httpx
from dotenv import load_dotenv

# Add parent directory to path to allow imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from commentaryAgent.commentary_agent import CommentaryAgent, CommentaryRequest

# Load environment variables from .env file if present
env_path = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"
)
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
    print(f"Loaded environment variables from: {env_path}")
else:
    load_dotenv()
    print("Attempted to load .env file from default locations")

# Use Bible API URL from environment variable
if "BIBLE_API_URL" not in os.environ:
    print("Error: BIBLE_API_URL environment variable not set")
    print("Please set your Bible API URL in the .env file or environment")
    sys.exit(1)
print(f"Using Bible API at: {os.environ['BIBLE_API_URL']}")


async def main():
    """Run example CommentaryAgent requests."""
    # Check if GROQ API key is set - using try/except for required environment variables
    try:
        api_key = os.environ["GROQ_API_KEY"]
    except KeyError:
        print("Error: GROQ_API_KEY environment variable not set")
        print("Please set your Groq API key in the .env file or environment")
        return

    try:
        # Get model from environment variable
        model_name = os.environ.get("COMMENTARY_AGENT_MODEL")
        print(f"Using model from environment: {model_name}")

        # Initialize the CommentaryAgent
        config = {
            # Don't set model_name here, let it use the environment variable
            "use_embeddings": False,
        }
        commentary_agent = CommentaryAgent(config=config)

        # Example 1: Single verse commentary
        print("=== EXAMPLE 1: SINGLE VERSE COMMENTARY ===")
        single_verse_request = CommentaryRequest()
        single_verse_request.verse_reference = "John 3:16"
        single_verse_request.commentary_type = "complete"
        single_verse_request.user_preferences = {"denomination": "non-denominational"}

        # Execute the request
        print(f"Generating commentary for {single_verse_request.verse_reference}...")
        single_verse_response = await commentary_agent.execute(single_verse_request)

        # Display the response
        if single_verse_response.success:
            print("\n=== SINGLE VERSE COMMENTARY RESULT ===")
            verse = single_verse_response.verses[0]
            print(f"Verse: {verse.get('reference')} - {verse.get('text')}")
            print("\nHISTORICAL CONTEXT:")
            print(single_verse_response.historical_context)
            print("\nTHEOLOGICAL SIGNIFICANCE:")
            print(single_verse_response.theological_significance)
            print("\nCROSS REFERENCES:")
            if single_verse_response.cross_references:
                for ref in single_verse_response.cross_references:
                    print(f"- {ref.get('reference')}: {ref.get('relevance')}")
            print("\nPRACTICAL APPLICATION:")
            print(single_verse_response.practical_application)
            print("\nSUMMARY:")
            print(single_verse_response.commentary_summary)
        else:
            print(f"Error: {single_verse_response.error}")

        # Example 2: Multi-verse commentary using verse range
        print("\n\n=== EXAMPLE 2: MULTI-VERSE COMMENTARY (VERSE RANGE) ===")
        # Create a fresh agent instance for each example
        commentary_agent = CommentaryAgent(config=config)

        range_request = CommentaryRequest()
        range_request.verse_reference = "Genesis 1:1-3"  # Using verse range notation
        range_request.commentary_type = "complete"
        range_request.user_preferences = {"denomination": "non-denominational"}

        # Execute the request
        print(f"Generating commentary for {range_request.verse_reference}...")
        range_response = await commentary_agent.execute(range_request)

        # Display the response
        if range_response.success and range_response.is_multi_verse:
            print("\n=== VERSE RANGE COMMENTARY RESULT ===")

            # Print all verses
            print("\nVERSES:")
            for verse in range_response.verses:
                print(f"{verse.get('reference')}: {verse.get('text')}")

            # Print the integrated commentary
            print("\n== INTEGRATED COMMENTARY ==")
            print("\nHISTORICAL CONTEXT:")
            print(range_response.historical_context)
            print("\nTHEOLOGICAL SIGNIFICANCE:")
            print(range_response.theological_significance)
            print("\nCROSS REFERENCES:")
            if range_response.cross_references:
                for ref in range_response.cross_references:
                    print(f"- {ref.get('reference')}: {ref.get('relevance')}")
            print("\nPRACTICAL APPLICATION:")
            print(range_response.practical_application)
            print("\nSUMMARY:")
            print(range_response.commentary_summary)

            # Print individual verse commentaries
            print("\n== INDIVIDUAL VERSE COMMENTARIES ==")
            if range_response.individual_commentaries:
                for i, commentary in enumerate(range_response.individual_commentaries):
                    print(f"\nVerse {i+1}: {commentary.get('verse_reference')}")
                    print(f"Summary: {commentary.get('commentary_summary')[:150]}...")
        else:
            print(f"Error: {range_response.error}")

        # Example 3: Multi-verse commentary using comma-separated references
        print("\n\n=== EXAMPLE 3: MULTI-VERSE COMMENTARY (COMMA-SEPARATED) ===")
        # Create a fresh agent instance for each example
        commentary_agent = CommentaryAgent(config=config)

        multi_ref_request = CommentaryRequest()
        multi_ref_request.verse_reference = (
            "John 3:16, Romans 8:28"  # Comma-separated references
        )
        multi_ref_request.commentary_type = "complete"
        multi_ref_request.user_preferences = {"denomination": "non-denominational"}

        # Execute the request
        print(f"Generating commentary for {multi_ref_request.verse_reference}...")
        multi_ref_response = await commentary_agent.execute(multi_ref_request)

        # Display the response
        if multi_ref_response.success and multi_ref_response.is_multi_verse:
            print("\n=== MULTI-REFERENCE COMMENTARY RESULT ===")

            # Print all verses
            print("\nVERSES:")
            for verse in multi_ref_response.verses:
                print(f"{verse.get('reference')}: {verse.get('text')}")

            # Print the integrated commentary
            print("\n== INTEGRATED COMMENTARY ==")
            print("\nHISTORICAL CONTEXT:")
            print(multi_ref_response.historical_context)
            print("\nTHEOLOGICAL SIGNIFICANCE:")
            print(multi_ref_response.theological_significance)
            print("\nSUMMARY:")
            print(multi_ref_response.commentary_summary[:200] + "...")

            # Print individual verse commentaries
            print("\n== INDIVIDUAL VERSE COMMENTARIES ==")
            if multi_ref_response.individual_commentaries:
                for i, commentary in enumerate(
                    multi_ref_response.individual_commentaries
                ):
                    print(f"\nVerse {i+1}: {commentary.get('verse_reference')}")
                    print(f"Summary: {commentary.get('commentary_summary')[:150]}...")
        else:
            print(f"Error: {multi_ref_response.error}")

    except Exception as e:
        print(f"Error during execution: {str(e)}")


if __name__ == "__main__":
    # Run the example
    asyncio.run(main())
