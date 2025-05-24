"""
Example usage of WebSearchAgent.

This script demonstrates how to use the WebSearchAgent to search the web
using DuckDuckGo and process the results.
"""

import os
import sys
import asyncio
import logging

# Add the parent directory to the path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from webSearchAgent import WebSearchAgent, WebSearchRequest

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("example_usage")


async def run_search(query: str, num_results: int = 5):
    """
    Run a web search using WebSearchAgent.

    Args:
        query: The search query
        num_results: Number of results to return
    """
    try:
        logger.info(f"Searching for: {query}")

        # Initialize the agent
        agent = WebSearchAgent()

        # Create the search request
        request = WebSearchRequest(
            query=query, num_results=num_results, safe_search=True
        )

        # Execute the search
        response = await agent.execute(request)

        # Check if the search was successful
        if response.success:
            logger.info(
                f"Search completed in {response.search_time_ms:.2f}ms, found {len(response.results)} results"
            )

            # Print the results
            for i, result in enumerate(response.results, 1):
                print(f"\n[{i}] {result.title}")
                print(f"    URL: {result.url}")
                print(f"    {result.snippet}")
        else:
            logger.error(f"Search failed: {response.error}")

    except Exception as e:
        logger.exception(f"Error running search: {e}")


async def main():
    """
    Main function to run example searches.
    """
    print("=== WebSearchAgent Example ===\n")

    # List of example queries
    queries = [
        "Bible verses about love",
        "Recent developments in Biblical archaeology",
        "What is the meaning of Psalm 23",
    ]

    # Ask the user to select a query or enter their own
    print("Select a query to search:")
    for i, query in enumerate(queries, 1):
        print(f"{i}. {query}")
    print(f"{len(queries) + 1}. Enter your own query")

    try:
        choice = int(input("\nEnter your choice (1-4): "))

        if 1 <= choice <= len(queries):
            # Use a predefined query
            query = queries[choice - 1]
        else:
            # Get custom query from user
            query = input("\nEnter your search query: ")

        # Get number of results
        try:
            num_results = int(input("\nHow many results (1-10): "))
            num_results = max(1, min(10, num_results))  # Limit between 1 and 10
        except ValueError:
            num_results = 5  # Default

        print("\n")
        await run_search(query, num_results)

    except ValueError:
        logger.error("Invalid choice. Please enter a number.")
    except KeyboardInterrupt:
        logger.info("Search cancelled by user.")


if __name__ == "__main__":
    asyncio.run(main())
