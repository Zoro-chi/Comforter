#!/usr/bin/env python3
"""
Example usage of the PersonalizedDevotionalCreator Agent

This script demonstrates various ways to use the PersonalizedDevotionalCreator
for generating personalized devotional content based on user preferences,
reading history, and chat context.
"""

import asyncio
import sys
import os
from datetime import datetime, timedelta
from typing import List, Dict, Any

# Add the parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from personalizedDevotionalAgent.personalized_devotional_agent import (
    PersonalizedDevotionalAgent,
)
from personalizedDevotionalAgent.schemas import (
    PersonalizedDevotionalRequest,
    PersonalizedDevotionalResponse,
    SermonRequest,
    ReadingContext,
    ChatContext,
)


async def example_basic_personalized_devotional():
    """
    Example 1: Generate a basic personalized devotional
    """
    print("=" * 60)
    print("Example 1: Basic Personalized Devotional")
    print("=" * 60)

    agent = PersonalizedDevotionalAgent()

    request = PersonalizedDevotionalRequest(
        user_id="user_12345",
        user_preferences={
            "tradition": "protestant",
            "communication_style": "conversational",
            "content_focus": ["growth", "prayer"],
            "scripture_version": "ESV",
        },
        reading_history=["Psalm 23", "John 3:16", "Romans 8:28"],
        recent_chat_topics=[
            "anxiety about work",
            "trusting God's plan",
            "prayer life improvement",
        ],
        length="medium",
    )

    try:
        response = await agent.process_request_direct(request)

        print(f"Title: {response.title}")
        print(f"\nScripture References: {', '.join(response.scripture_references)}")
        print(f"\nDevotional Text:\n{response.devotional_text}")
        print(f"\nReflection Questions:")
        for i, question in enumerate(response.reflection_questions, 1):
            print(f"  {i}. {question}")
        print(f"\nPrayer Points:")
        for i, point in enumerate(response.prayer_points, 1):
            print(f"  {i}. {point}")

        if response.next_suggested_reading:
            print(
                f"\nSuggested Next Reading: {', '.join(response.next_suggested_reading)}"
            )

    except Exception as e:
        print(f"Error generating devotional: {e}")


async def example_catholic_formal_devotional():
    """
    Example 2: Generate a devotional for Catholic user with formal communication style
    """
    print("\n" + "=" * 60)
    print("Example 2: Catholic Formal Devotional")
    print("=" * 60)

    agent = PersonalizedDevotionalAgent()

    request = PersonalizedDevotionalRequest(
        user_id="catholic_user_456",
        user_preferences={
            "tradition": "catholic",
            "communication_style": "formal",
            "content_focus": ["scripture", "community"],
            "scripture_version": "NABRE",
        },
        reading_history=["Matthew 5:1-12", "Luke 1:26-38", "1 Corinthians 13"],
        recent_chat_topics=[
            "Mary's example of faith",
            "serving others",
            "liturgical calendar",
        ],
        prayer_requests=["guidance in vocation", "family unity", "parish community"],
        current_life_season="discernment",
        length="long",
    )

    try:
        response = await agent.process_request_direct(request)

        print(f"Title: {response.title}")
        print(f"\nScripture: {', '.join(response.scripture_references)}")
        print(f"\nDevotional:\n{response.devotional_text[:500]}...")
        print(f"\nPersonalization Notes: {response.personalization_notes}")

    except Exception as e:
        print(f"Error generating Catholic devotional: {e}")


async def example_devotional_with_sermon():
    """
    Example 3: Generate a devotional with sermon content
    """
    print("\n" + "=" * 60)
    print("Example 3: Devotional with Sermon Generation")
    print("=" * 60)

    agent = PersonalizedDevotionalAgent()

    request = PersonalizedDevotionalRequest(
        user_id="pastor_user_789",
        user_preferences={
            "tradition": "nondenominational",
            "communication_style": "conversational",
            "content_focus": ["scripture", "growth", "community"],
            "scripture_version": "NIV",
        },
        reading_history=["Ephesians 4:1-16", "1 Peter 2:9-12", "Acts 2:42-47"],
        recent_chat_topics=["church unity", "spiritual gifts", "discipleship"],
        include_sermon=True,
        sermon_request=SermonRequest(
            sermon_type="expository",
            target_audience="adults",
            service_type="sunday_morning",
            duration_minutes=25,
        ),
        length="long",
    )

    try:
        response = await agent.process_request_direct(request)

        print(f"Title: {response.title}")
        print(f"\nDevotional Summary: {response.devotional_text[:300]}...")

        if response.sermon_content:
            print(f"\nSermon Title: {response.sermon_content.title}")
            print(f"Main Scripture: {response.sermon_content.main_scripture}")
            print(f"\nSermon Outline:")
            for i, point in enumerate(response.sermon_content.outline, 1):
                print(f"  {i}. {point}")
            print(f"\nKey Applications:")
            for app in response.sermon_content.applications:
                print(f"  • {app}")

    except Exception as e:
        print(f"Error generating devotional with sermon: {e}")


async def example_comfort_focused_devotional():
    """
    Example 4: Generate a devotional focused on comfort and healing
    """
    print("\n" + "=" * 60)
    print("Example 4: Comfort-Focused Devotional")
    print("=" * 60)

    agent = PersonalizedDevotionalAgent()

    request = PersonalizedDevotionalRequest(
        user_id="user_in_grief_101",
        user_preferences={
            "tradition": "christian",
            "communication_style": "gentle",
            "content_focus": ["comfort", "prayer"],
            "scripture_version": "ESV",
        },
        reading_history=["Psalm 23", "2 Corinthians 1:3-4", "Isaiah 41:10"],
        recent_chat_topics=[
            "loss of loved one",
            "finding hope",
            "God's presence in pain",
        ],
        prayer_requests=[
            "healing from grief",
            "strength for each day",
            "peace in sorrow",
        ],
        current_life_season="grief",
        preferred_themes=["hope", "God's presence", "healing"],
        length="medium",
    )

    try:
        response = await agent.process_request_direct(request)

        print(f"Title: {response.title}")
        print(f"\nComforting Words:\n{response.devotional_text}")
        print(f"\nGentle Reflections:")
        for question in response.reflection_questions:
            print(f"  • {question}")
        print(f"\nPrayers for Comfort:")
        for prayer in response.prayer_points:
            print(f"  • {prayer}")

    except Exception as e:
        print(f"Error generating comfort devotional: {e}")


async def example_growth_oriented_devotional():
    """
    Example 5: Generate a devotional focused on spiritual growth
    """
    print("\n" + "=" * 60)
    print("Example 5: Spiritual Growth Devotional")
    print("=" * 60)

    agent = PersonalizedDevotionalAgent()

    # Simulate reading context with detailed history
    reading_context = ReadingContext(
        recent_readings=["Romans 12:1-8", "Galatians 5:22-23", "Philippians 2:12-13"],
        favorite_books=["Psalms", "Proverbs", "Romans"],
        reading_pattern="daily",
        current_study_focus="spiritual disciplines",
        completed_studies=["Book of James", "Sermon on the Mount"],
    )

    # Simulate chat context
    chat_context = ChatContext(
        recent_topics=[
            "developing discipline",
            "growing in patience",
            "serving others",
        ],
        recurring_questions=["How to hear God's voice?", "What is my purpose?"],
        spiritual_concerns=[
            "lack of consistency in devotions",
            "wanting deeper relationship",
        ],
        growth_areas=["prayer life", "Bible study", "witnessing"],
    )

    request = PersonalizedDevotionalRequest(
        user_id="growing_believer_202",
        user_preferences={
            "tradition": "protestant",
            "communication_style": "conversational",
            "content_focus": ["growth", "scripture", "prayer"],
            "scripture_version": "ESV",
        },
        reading_context=reading_context,
        chat_context=chat_context,
        custom_focus="developing spiritual disciplines",
        length="long",
    )

    try:
        response = await agent.process_request_direct(request)

        print(f"Title: {response.title}")
        print(f"Focus Area: Spiritual Growth & Disciplines")
        print(f"\nKey Scripture: {', '.join(response.scripture_references)}")
        print(f"\nGrowth-Oriented Content:\n{response.devotional_text[:400]}...")
        print(f"\nReflection for Growth:")
        for question in response.reflection_questions[:3]:
            print(f"  • {question}")

    except Exception as e:
        print(f"Error generating growth devotional: {e}")


async def example_batch_devotional_generation():
    """
    Example 6: Generate devotionals for multiple users (batch processing)
    """
    print("\n" + "=" * 60)
    print("Example 6: Batch Devotional Generation")
    print("=" * 60)

    agent = PersonalizedDevotionalAgent()

    users = [
        {
            "user_id": "batch_user_1",
            "preferences": {
                "tradition": "protestant",
                "communication_style": "conversational",
            },
            "topics": ["faith", "trust"],
        },
        {
            "user_id": "batch_user_2",
            "preferences": {"tradition": "catholic", "communication_style": "formal"},
            "topics": ["service", "love"],
        },
        {
            "user_id": "batch_user_3",
            "preferences": {"tradition": "orthodox", "communication_style": "gentle"},
            "topics": ["prayer", "contemplation"],
        },
    ]

    print("Generating devotionals for multiple users...")

    for i, user in enumerate(users, 1):
        request = PersonalizedDevotionalRequest(
            user_id=user["user_id"],
            user_preferences=user["preferences"],
            recent_chat_topics=user["topics"],
            length="short",
        )

        try:
            response = await agent.process_request_direct(request)
            print(f"\n--- User {i} ({user['preferences']['tradition']}) ---")
            print(f"Title: {response.title}")
            print(f"Preview: {response.devotional_text[:150]}...")

        except Exception as e:
            print(f"Error for user {i}: {e}")


async def main():
    """
    Run all examples
    """
    print("PersonalizedDevotionalCreator Agent Examples")
    print("=" * 60)

    examples = [
        example_basic_personalized_devotional,
        example_catholic_formal_devotional,
        example_devotional_with_sermon,
        example_comfort_focused_devotional,
        example_growth_oriented_devotional,
        example_batch_devotional_generation,
    ]

    for example in examples:
        try:
            await example()
            await asyncio.sleep(1)  # Brief pause between examples
        except Exception as e:
            print(f"Error running example {example.__name__}: {e}")

    print("\n" + "=" * 60)
    print("All examples completed!")
    print("=" * 60)


if __name__ == "__main__":
    # Run the examples
    asyncio.run(main())
