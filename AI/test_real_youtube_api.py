#!/usr/bin/env python3
"""
Real YouTube API test script for personalized devotional agent
"""

import os
import sys
import asyncio
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Add the AI directory to the path
sys.path.insert(0, os.path.dirname(__file__))

from personalizedDevotionalAgent.youtube_search import (
    search_devotional_videos,
    YouTubeSearcher,
)


async def test_real_youtube_api():
    """Test with real YouTube API"""

    print("Testing with REAL YouTube API...")
    print("=" * 50)

    # Check if credentials are loaded
    api_key = os.getenv("YOUTUBE_API_KEY")
    channel_id = os.getenv("YOUTUBE_CHANNEL_ID")

    if not api_key:
        print("❌ YOUTUBE_API_KEY not found in environment")
        return False

    if not channel_id:
        print("⚠️  YOUTUBE_CHANNEL_ID not found - will search all channels")
    else:
        print(f"✅ Channel ID: {channel_id}")

    print(f"✅ API Key loaded: {api_key[:10]}...")
    print()

    # Create searcher instance
    searcher = YouTubeSearcher()

    # Test verses to search for
    test_verses = [
        ("John 3:16", "love"),
        ("Psalm 23:1", "shepherd"),
        ("Romans 8:28", "purpose"),
        ("Philippians 4:13", "strength"),
        ("Isaiah 41:10", "fear not"),
    ]

    successful_searches = 0
    total_videos_found = 0

    for verse, theme in test_verses:
        print(f"🔍 Searching for: {verse} (theme: {theme})")

        try:
            # Search using the convenience function
            result = search_devotional_videos(verse, theme)

            if result["success"] and result["videos"]:
                successful_searches += 1
                videos_count = len(result["videos"])
                total_videos_found += videos_count

                print(f"✅ Found {videos_count} video(s)")

                # Show details of the first video
                first_video = result["videos"][0]
                print(f"   📺 Title: {first_video['title']}")
                print(f"   🔗 URL: {first_video['url']}")
                print(f"   📺 Channel: {first_video['channelTitle']}")
                print(f"   🖼️  Thumbnail: {first_video['thumbnail']}")
                print()

            else:
                print(f"❌ No videos found for {verse}")
                if result.get("error"):
                    print(f"   Error: {result['error']}")
                print()

        except Exception as e:
            print(f"❌ Error searching for {verse}: {str(e)}")
            print()

    # Summary
    print("=" * 50)
    print(f"Test Summary:")
    print(f"✅ Successful searches: {successful_searches}/{len(test_verses)}")
    print(f"📺 Total videos found: {total_videos_found}")

    if successful_searches > 0:
        print(f"\n🎉 YouTube integration is working with your API!")
        return True
    else:
        print(f"\n❌ No successful searches. Check your API key and channel content.")
        return False


async def test_specific_verse():
    """Test a specific verse that should definitely have results"""

    print("\n" + "=" * 50)
    print("Testing specific verse search...")

    # Test with a very common verse
    verse = "John 3:16"
    theme = "salvation"

    print(f"🔍 Detailed search for: {verse}")

    searcher = YouTubeSearcher()

    try:
        result = searcher.search_videos_for_verse(
            verse_reference=verse,
            verse_text="For God so loved the world that he gave his one and only Son...",
            topic=theme,
            max_results=3,
        )

        print(f"📊 Search result: {result['success']}")
        print(f"📊 Videos found: {len(result.get('videos', []))}")

        if result["success"] and result["videos"]:
            print("\n📺 Video details:")
            for i, video in enumerate(result["videos"], 1):
                print(f"\n   Video {i}:")
                print(f"   Title: {video['title']}")
                print(f"   Description: {video['description'][:100]}...")
                print(f"   Published: {video['publishedAt']}")
                print(f"   URL: {video['url']}")
                print(f"   Embed URL: {video['embedUrl']}")

        return result["success"]

    except Exception as e:
        print(f"❌ Error in detailed search: {str(e)}")
        return False


if __name__ == "__main__":
    print("🚀 Real YouTube API Integration Test")
    print("Testing YouTube video search for Bible verses...")
    print()

    # Run the tests
    success1 = asyncio.run(test_real_youtube_api())
    success2 = asyncio.run(test_specific_verse())

    if success1 or success2:
        print("\n🎯 Integration Test Result: SUCCESS! ✅")
        print("\nYour YouTube integration is ready for production!")
        print("\nNext steps:")
        print("1. ✅ YouTube API credentials configured")
        print("2. ✅ Search functionality working")
        print("3. 🔄 Deploy to your AI service")
        print("4. 🧪 Test in your app with real devotionals")
    else:
        print("\n❌ Integration Test Result: NEEDS ATTENTION")
        print("\nTroubleshooting:")
        print("1. Check your YouTube API key is valid")
        print("2. Ensure your channel has public videos")
        print("3. Verify API quotas aren't exceeded")
        print("4. Check video titles contain searchable keywords")
