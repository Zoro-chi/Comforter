"""
WebSearchAgent - Agent that provides web search functionality using DuckDuckGo.

This agent integrates with DuckDuckGo search API to provide web search capability,
allowing the chatbot to retrieve up-to-date information from the web without requiring API keys.
"""

from .web_search_agent import (
    WebSearchAgent,
    WebSearchRequest,
    WebSearchResponse,
    SearchResult,
)

__all__ = ["WebSearchAgent", "WebSearchRequest", "WebSearchResponse", "SearchResult"]
