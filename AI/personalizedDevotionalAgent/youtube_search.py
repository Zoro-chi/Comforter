"""
YouTube Search Utility for AI Service

This module provides YouTube video search functionality for personalized devotionals
based on Bible verses and themes. It integrates with the YouTube Data API v3.

Environment Variables Required:
- YOUTUBE_API_KEY: Your YouTube Data API v3 key
- YOUTUBE_CHANNEL_ID: The channel ID to search within (optional)
"""

import os
import logging
import re
from typing import Dict, List, Optional, Any
import requests
from urllib.parse import quote

logger = logging.getLogger("utils.youtube_search")


class YouTubeSearcher:
    """
    YouTube video search utility for finding relevant videos based on Bible verses.
    """

    def __init__(self):
        self.api_key = os.getenv("YOUTUBE_API_KEY")
        self.channel_id = os.getenv("YOUTUBE_CHANNEL_ID")
        self.base_url = "https://www.googleapis.com/youtube/v3/search"

        if not self.api_key:
            logger.warning("YOUTUBE_API_KEY not found in environment variables")

        if not self.channel_id:
            logger.info("YOUTUBE_CHANNEL_ID not set - will search all channels")

    def search_videos_for_verse(
        self,
        verse_reference: str,
        verse_text: str = "",
        topic: str = "",
        max_results: int = 5,
    ) -> Dict[str, Any]:
        """
        Search for YouTube videos relevant to a Bible verse.

        Args:
            verse_reference: Bible verse reference (e.g., "John 3:16")
            verse_text: The actual text of the verse (optional)
            topic: Additional topic/theme (optional)
            max_results: Maximum number of videos to return

        Returns:
            Dictionary containing search results and metadata
        """
        if not self.api_key:
            return {
                "success": False,
                "error": "YouTube API key not configured",
                "videos": [],
            }

        try:
            # Build search query
            search_query = self._build_search_query(verse_reference, verse_text, topic)

            # Make API request
            videos = self._search_youtube_api(search_query, max_results)

            return {
                "success": True,
                "videos": videos,
                "search_query": search_query,
                "total_results": len(videos),
            }

        except Exception as e:
            logger.error(f"YouTube search failed: {str(e)}")
            return {"success": False, "error": str(e), "videos": []}

    def _build_search_query(
        self, verse_reference: str, verse_text: str, topic: str
    ) -> str:
        """
        Build an effective search query from the verse and topic.
        """
        query_parts = []

        # Extract book name from verse reference
        book_match = re.match(r"^(\d?\s*\w+)", verse_reference)
        if book_match:
            book_name = book_match.group(1).strip()
            query_parts.append(book_name)

        # Add the verse reference
        query_parts.append(verse_reference)

        # Add topic if provided
        if topic:
            query_parts.append(topic)

        # Add devotional keywords to improve relevance
        devotional_keywords = ["devotional", "Bible study", "Scripture", "sermon"]
        query_parts.extend(devotional_keywords[:2])  # Add first 2 keywords

        # Join and clean the query
        query = " ".join(query_parts)

        # Remove excessive spaces and special characters
        query = re.sub(r"\s+", " ", query).strip()

        return query

    def _search_youtube_api(self, query: str, max_results: int) -> List[Dict[str, Any]]:
        """
        Make the actual YouTube API search request.
        """
        params = {
            "part": "snippet",
            "q": query,
            "type": "video",
            "maxResults": max_results,
            "key": self.api_key,
            "order": "relevance",
            "videoEmbeddable": "true",  # Only embeddable videos
            "videoSyndicated": "true",  # Only syndicated videos
        }

        # Add channel filter if specified
        if self.channel_id:
            params["channelId"] = self.channel_id

        logger.info(f"Searching YouTube with query: {query}")

        response = requests.get(self.base_url, params=params)
        response.raise_for_status()

        data = response.json()
        videos = []

        for item in data.get("items", []):
            video = self._parse_video_item(item)
            if video:
                videos.append(video)

        logger.info(f"Found {len(videos)} relevant videos")
        return videos

    def _parse_video_item(self, item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """
        Parse a YouTube API video item into our format.
        """
        try:
            snippet = item["snippet"]
            video_id = item["id"]["videoId"]

            return {
                "id": video_id,
                "title": snippet["title"],
                "description": snippet["description"][:500],  # Truncate description
                "thumbnail": snippet["thumbnails"]["high"]["url"],
                "publishedAt": snippet["publishedAt"],
                "channelTitle": snippet["channelTitle"],
                "channelId": snippet["channelId"],
                "url": f"https://www.youtube.com/watch?v={video_id}",
                "embedUrl": f"https://www.youtube-nocookie.com/embed/{video_id}",
                "duration": None,  # Would need additional API call to get duration
            }
        except (KeyError, TypeError) as e:
            logger.warning(f"Failed to parse video item: {e}")
            return None

    def get_video_details(self, video_id: str) -> Optional[Dict[str, Any]]:
        """
        Get detailed information about a specific video.
        """
        if not self.api_key:
            return None

        try:
            url = "https://www.googleapis.com/youtube/v3/videos"
            params = {
                "part": "snippet,contentDetails,statistics",
                "id": video_id,
                "key": self.api_key,
            }

            response = requests.get(url, params=params)
            response.raise_for_status()

            data = response.json()
            items = data.get("items", [])

            if items:
                return self._parse_video_details(items[0])

            return None

        except Exception as e:
            logger.error(f"Failed to get video details for {video_id}: {e}")
            return None

    def _parse_video_details(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """
        Parse detailed video information.
        """
        snippet = item["snippet"]
        content_details = item.get("contentDetails", {})
        statistics = item.get("statistics", {})

        return {
            "id": item["id"],
            "title": snippet["title"],
            "description": snippet["description"],
            "thumbnail": snippet["thumbnails"]["high"]["url"],
            "publishedAt": snippet["publishedAt"],
            "channelTitle": snippet["channelTitle"],
            "duration": content_details.get("duration"),
            "viewCount": statistics.get("viewCount"),
            "likeCount": statistics.get("likeCount"),
            "tags": snippet.get("tags", []),
        }


# Utility functions for integration with devotional agents


def search_devotional_videos(verse_reference: str, theme: str = "") -> Dict[str, Any]:
    """
    Convenience function for searching devotional videos.

    Args:
        verse_reference: Bible verse reference (e.g., "Psalm 23:1")
        theme: Optional theme or topic

    Returns:
        Search results dictionary
    """
    searcher = YouTubeSearcher()
    return searcher.search_videos_for_verse(
        verse_reference=verse_reference,
        topic=theme,
        max_results=3,  # Limit to top 3 results for devotionals
    )


def get_best_video_for_verse(verse_reference: str, theme: str = "") -> Optional[str]:
    """
    Get the best (most relevant) video URL for a Bible verse.

    Args:
        verse_reference: Bible verse reference
        theme: Optional theme

    Returns:
        YouTube video URL or None if no suitable video found
    """
    results = search_devotional_videos(verse_reference, theme)

    if results["success"] and results["videos"]:
        # Return the first (most relevant) video
        return results["videos"][0]["url"]

    return None


if __name__ == "__main__":
    # Test the YouTube search functionality
    searcher = YouTubeSearcher()
    results = searcher.search_videos_for_verse("John 3:16", "", "love")
    print(f"Search results: {results}")
