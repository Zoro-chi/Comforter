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


async def main():
    """Run all examples."""
    # Uncomment the examples you want to run
    await generate_gratitude_prayer()
    await generate_intercessory_prayer()
    await generate_guidance_prayer()
    await generate_confession_prayer()
    await generate_from_natural_language()
    await generate_direct_from_string()  # Added new example


if __name__ == "__main__":
    asyncio.run(main())
