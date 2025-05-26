#!/usr/bin/env python
"""
Test script for WebSearchAgent's Christian content filtering
"""

import os
import sys
import asyncio
import logging
from web_search_agent import WebSearchAgent, WebSearchRequest

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("test_filtering")

async def test_filtering():
    """Test the Christian content filtering with different queries"""
    logger.info("Initializing WebSearchAgent for testing...")
    agent = WebSearchAgent()
    
    # Test queries - some are likely to have non-Christian spiritual content
    test_queries = [
        "latest spiritual news May 2025",
        "astrology predictions for Christians",
        "Dead Sea Scrolls latest research",
        "meditation techniques for peace"
    ]
    
    for query in test_queries:
        logger.info(f"==== Testing query: {query} ====")
        
        # Create request
        request = WebSearchRequest(
            query=query,
            num_results=10,
            safe_search=True
        )
        
        # Process the request
        response = await agent.execute(request)
        
        # Display results
        logger.info(f"Query success: {response.success}")
        logger.info(f"Total results: {len(response.results)}")
        
        if response.results:
            logger.info("Sample results:")
            for i, result in enumerate(response.results[:3], 1):
                logger.info(f"  {i}. {result.title}")
                logger.info(f"     URL: {result.url}")
                logger.info(f"     Snippet: {result.snippet[:100]}...\n")
        else:
            logger.info("No results found.")
    
    logger.info("Testing completed.")

if __name__ == "__main__":
    asyncio.run(test_filtering())
