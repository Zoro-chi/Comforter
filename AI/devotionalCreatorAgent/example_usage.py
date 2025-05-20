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


async def generate_verse_of_the_day():
    """
    Generate the verse of the day with commentary.
    """
    print("\n=== GENERATING VERSE OF THE DAY ===\n")

    # Initialize the agent
    agent = DevotionalCreatorAgent()

    try:
        # Get verse of the day with commentary
        response = await agent.get_verse_of_the_day(translation="KJV")
    finally:
        # Clean up resources
        await agent.cleanup()

    if response.success:
        print(f"Date: {response.date}")

        if response.special_day:
            print(f"Special Day: {response.special_day}")

        if response.theme:
            print(f"Theme: {response.theme}")

        print(f"\nVerse: {response.verse_reference} ({response.translation})")
        print(f'"{response.verse_text}"')
        print(f"\nCommentary:")
        print(response.commentary)
    else:
        print(f"Error: {response.error}")


async def get_verse_of_the_day():
    """
    Demonstrates the Verse of the Day functionality with commentary.
    """
    print("\n=== VERSE OF THE DAY ===\n")

    # Initialize the agent
    agent = DevotionalCreatorAgent()

    try:
        # Get different translations to demonstrate versatility
        translations = ["KJV", "NIV", "ESV"]

        for translation in translations:
            print(f"\n--- Verse of the Day ({translation}) ---\n")

            # Get verse of the day
            response = await agent.get_verse_of_the_day(translation=translation)

            if response.success:
                print(f"Date: {response.date}")
                if response.special_day:
                    print(f"Special Day: {response.special_day}")
                if response.theme:
                    print(f"Theme: {response.theme}")
                print(f"Reference: {response.verse_reference}")
                print(f"Translation: {response.translation}")
                print("\nVerse Text:")
                print(response.verse_text)
                print("\nCommentary:")
                print(response.commentary)
            else:
                print(f"Error: {response.error}")

            # Only get one translation in real usage
            break
    finally:
        # Clean up resources
        await agent.cleanup()


async def demonstrate_special_day_detection():
    """
    Demonstrates the special day detection and verse selection for various dates.
    """
    print("\n=== SPECIAL DAY DETECTION DEMO ===\n")

    # Initialize the agent with the VerseOfTheDaySelector directly
    agent = DevotionalCreatorAgent()

    try:
        # Test dates (Christmas, Easter 2023, New Year's Day)
        test_dates = [
            datetime(2023, 12, 25),  # Christmas
            datetime(2023, 4, 9),  # Easter 2023
            datetime(2023, 1, 1),  # New Year's Day
            datetime(2023, 11, 23),  # Thanksgiving (approx)
            datetime.now(),  # Today
        ]

        for date in test_dates:
            print(f"\n--- Testing Date: {date.strftime('%Y-%m-%d')} ---")

            # Use the verse selector directly
            special_day_info = agent.verse_selector._detect_special_day(date)

            if special_day_info:
                print(f"Detected: {special_day_info['name']}")
                verse_info = agent.verse_selector.select_verse(date=date)
                print(f"Selected verse: {verse_info['verse_reference']}")
                print(f"Theme: {verse_info.get('theme', 'N/A')}")
            else:
                print("No special day detected")
                verse_info = agent.verse_selector.select_verse(date=date)
                print(f"Regular verse: {verse_info['verse_reference']}")
    finally:
        # Clean up resources
        await agent.cleanup()


async def main():
    """
    Run the example functions.
    """
    # Uncomment functions to run them
    await generate_simple_devotional()
    await generate_themed_devotional()
    await get_verse_of_the_day()
    await demonstrate_special_day_detection()


if __name__ == "__main__":
    asyncio.run(main())
