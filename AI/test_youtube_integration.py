#!/usr/bin/env python3
"""
Test sc        # Create a test request
        test_request = PersonalizedDevotionalRequest(
            user_id="test_user_123",
            user_preferences={
                "display_name": "Test User",
                "spiritual_tradition": "Christian",
                "communication_style": "conversational"
            },
            length=DevotionalLength.MEDIUM
        )ouTube integration in personalized devotional agent
"""

import os
import sys
import asyncio
from unittest.mock import patch

# Add the AI directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from personalizedDevotionalAgent.personalized_devotional_agent import (
    PersonalizedDevotionalAgent,
)
from personalizedDevotionalAgent.schemas import (
    PersonalizedDevotionalRequest,
    DevotionalLength,
)


async def test_youtube_integration():
    """Test the YouTube integration with mock data"""

    # Mock environment variables
    with patch.dict(
        os.environ,
        {"YOUTUBE_API_KEY": "test_key", "YOUTUBE_CHANNEL_ID": "test_channel"},
    ):

        # Create agent instance
        agent = PersonalizedDevotionalAgent()

        # Create a test request
        test_request = PersonalizedDevotionalRequest(
            user_id="test_user_123",
            user_preferences={
                "display_name": "Test User",
                "spiritual_tradition": "Christian",
                "communication_style": "conversational",
            },
            length=DevotionalLength.MEDIUM,
        )

        # Test the YouTube search method directly
        print("Testing YouTube search method...")

        # Mock the search_devotional_videos function to return test data
        def mock_search(verse, theme):
            return {
                "success": True,
                "videos": [
                    {
                        "id": "test123",
                        "title": "Test Video About John 3:16",
                        "url": "https://youtube.com/watch?v=test123",
                        "embedUrl": "https://youtube-nocookie.com/embed/test123",
                        "thumbnail": "https://img.youtube.com/vi/test123/hqdefault.jpg",
                        "channelTitle": "Test Channel",
                        "description": "A test video about the Bible verse",
                    }
                ],
            }

        # Patch the search function
        with patch(
            "personalizedDevotionalAgent.personalized_devotional_agent.search_devotional_videos",
            mock_search,
        ):
            video_result = await agent._search_youtube_video(["John 3:16"], "love")

            print(f"Video search result: {video_result}")

            if video_result["success"]:
                print("✅ YouTube search method works correctly!")
                print(f"Found video: {video_result['title']}")
                print(f"Video URL: {video_result['url']}")
                print(f"Embed URL: {video_result['embed_url']}")
            else:
                print(f"❌ Video search failed: {video_result.get('error')}")


if __name__ == "__main__":
    print("Testing YouTube integration in Personalized Devotional Agent")
    print("=" * 60)

    asyncio.run(test_youtube_integration())

    print("\nTest completed!")
