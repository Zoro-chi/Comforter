"""
Example usage of the DevotionalCreatorAgent.

This script demonstrates how to use the DevotionalCreatorAgent to generate
personalized devotionals with various configurations.
"""

import asyncio
import sys
import os
import json
from datetime import datetime, timedelta
from dotenv import load_dotenv

# Add parent directory to path so we can import our modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the agent
from devotionalCreatorAgent import DevotionalCreatorAgent, DevotionalRequest

# Load environment variables
load_dotenv()


async def generate_simple_devotional():
    """
    Generate a simple devotional with minimal parameters.
    """
    print("\n=== GENERATING SIMPLE DEVOTIONAL ===\n")

    # Initialize the agent
    agent = DevotionalCreatorAgent()

    try:
        # Create a request with minimal parameters
        request = DevotionalRequest(
            preferred_translation="KJV",
            length="short",
            include_prayer=True,
            include_reflection_questions=True,
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        print(f"Title: {response.title}")
        print(f"Date: {response.date}")
        print("\nScripture References:")
        for ref in response.scripture_references:
            print(
                f"- {ref}: {response.scripture_text.get(ref, '[Text not available]')}"
            )

        print("\nReflection:")
        print(response.reflection)

        if response.prayer:
            print("\nPrayer:")
            print(response.prayer)

        if response.reflection_questions:
            print("\nReflection Questions:")
            for question in response.reflection_questions:
                print(f"- {question}")

        print("\nEstimated Reading Time:", f"{response.estimated_reading_time} minutes")
    else:
        print("Error generating devotional:", response.error)


async def generate_themed_devotional():
    """
    Generate a devotional with a specific theme and focus verses.
    """
    print("\n=== GENERATING THEMED DEVOTIONAL ===\n")

    # Initialize the agent
    agent = DevotionalCreatorAgent()

    try:
        # Create a request with a specific theme and focus verses
        request = DevotionalRequest(
            theme="Showing Mercy and Kindness",
            focus_verses=["Philippians 4:6-7", "John 14:27", "Isaiah 26:3"],
            theological_focus="peace",
            preferred_translation="KJV",
            length="medium",
            include_prayer=True,
            include_reflection_questions=True,
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        print(f"Title: {response.title}")
        print(f"Date: {response.date}")
        print(f"Theme: {response.theme}")

        print("\nScripture References:")
        for ref in response.scripture_references:
            print(
                f"- {ref}: {response.scripture_text.get(ref, '[Text not available]')}"
            )

        print("\nReflection:")
        print(response.reflection)

        if response.prayer:
            print("\nPrayer:")
            print(response.prayer)

        if response.reflection_questions:
            print("\nReflection Questions:")
            for question in response.reflection_questions:
                print(f"- {question}")

        print("\nApplication:")
        print(response.application)

        print("\nEstimated Reading Time:", f"{response.estimated_reading_time} minutes")
    else:
        print("Error generating devotional:", response.error)


async def generate_personalized_devotional():
    """
    Generate a devotional personalized for a specific user.
    """
    print("\n=== GENERATING PERSONALIZED DEVOTIONAL ===\n")

    # Initialize the agent
    agent = DevotionalCreatorAgent()

    try:
        # Create user preferences
        user_preferences = {
            "denomination": "Anglican",
            "interests": ["success", "family", "spiritual growth"],
            "favorite_books": ["Matthew", "Revelations", "Psalms", "Proverbs"],
            "reading_level": "expert",
            "devotional_style": "practical",
        }

        # Recent reading history to avoid repetition
        reading_history = [
            {
                "date": (datetime.now().date() - timedelta(days=1)).isoformat(),
                "title": "God's Faithfulness",
                "verses": ["Lamentations 3:22-23"],
            },
            {
                "date": (datetime.now().date() - timedelta(days=2)).isoformat(),
                "title": "The Fruit of the Spirit",
                "verses": ["Galatians 5:22-23"],
            },
        ]

        # Create a personalized request
        request = DevotionalRequest(
            user_preferences=user_preferences,
            reading_history=reading_history,
            preferred_translation="KJV",
            length="long",
            include_prayer=True,
            include_reflection_questions=True,
        )

        # Execute the request and print the response
        response = await agent.execute(request)
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        print(f"Title: {response.title}")
        print(f"Date: {response.date}")

        print("\nScripture References:")
        for ref in response.scripture_references:
            print(
                f"- {ref}: {response.scripture_text.get(ref, '[Text not available]')}"
            )

        print("\nReflection:")
        print(response.reflection)

        if response.prayer:
            print("\nPrayer:")
            print(response.prayer)

        if response.reflection_questions:
            print("\nReflection Questions:")
            for question in response.reflection_questions:
                print(f"- {question}")

        print("\nApplication:")
        print(response.application)

        print("\nEstimated Reading Time:", f"{response.estimated_reading_time} minutes")
    else:
        print("Error generating devotional:", response.error)


async def main():
    """Main function to run the examples."""

    # Uncomment the examples you want to run
    await generate_simple_devotional()
    await generate_themed_devotional()
    await generate_personalized_devotional()


if __name__ == "__main__":
    asyncio.run(main())
