"""
Example script demonstrating the use of the ChatbotAgent.

This script shows how to create and use a ChatbotAgent with various tools,
i    # Print the response
    print("\n=== RESPONSE WITH MULTIPLE TOOLS ===")
    print(response.message)

    # Add debugging about the response
    print(f"\n=== RESPONSE METADATA ===")
    print(f"Success: {response.success}")
    print(f"Error: {response.error}")
    print(f"Tools used count: {len(response.tools_used)}")

    # Print tools used with enhanced details
    if response.tools_used:
        print("\n=== TOOLS USED ===")
        for i, tool in enumerate(response.tools_used, 1):
            print(f"\nTool {i}: {tool['tool']}")
            for arg_name, arg_value in tool['arguments'].items():
                print(f"  - {arg_name}: {repr(arg_value)}")
        print(f"\nTotal tools used: {len(response.tools_used)}")
    else:
        print("\nNo tools were used in generating this response.")ture search, prayer generation, and web search.
"""

import os
import sys
import asyncio
import logging
from typing import List

# Add the parent directory to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the ChatbotAgent
from chatbotAgent import ChatbotAgent, ChatbotRequest, Message

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("chatbot_example")


async def run_simple_example():
    """Run a simple example demonstrating the ChatbotAgent."""

    logger.info("Initializing ChatbotAgent...")
    agent = ChatbotAgent()

    # Create a simple request
    request = ChatbotRequest(
        message="Can you tell me about Psalm 23 and its meaning for Christians today?"
    )

    # Process the request
    logger.info("Sending request to ChatbotAgent...")
    response = await agent.execute(request)

    # Print the response
    print("\n=== RESPONSE ===")
    print(response.message)

    # Print tools used
    if response.tools_used:
        print("\n=== TOOLS USED ===")
        for tool in response.tools_used:
            print(f" - {tool['tool']}: {tool['arguments']}")

    await agent.cleanup()


async def run_conversation_example():
    """Run an example with conversation history."""

    logger.info("Initializing ChatbotAgent...")
    agent = ChatbotAgent()

    # Create conversation history
    conversation_history = [
        Message(role="user", content="What does the Bible say about love?"),
        Message(
            role="assistant",
            content="The Bible has many important passages about love. One of the most famous is 1 Corinthians 13, often called the 'love chapter,' which describes the characteristics of love. John 3:16 also shows God's love for humanity. Jesus taught that the greatest commandments are to love God and love your neighbor as yourself (Matthew 22:36-40).",
        ),
        Message(
            role="user",
            content="That's helpful. Can you elaborate on 1 Corinthians 13?",
        ),
    ]

    # Create a request with conversation history
    request = ChatbotRequest(
        message="That's helpful. Can you elaborate on 1 Corinthians 13?",
        conversation_history=conversation_history,
    )

    # Process the request
    logger.info("Sending request with conversation history...")
    response = await agent.execute(request)

    # Print the response
    print("\n=== RESPONSE WITH CONVERSATION HISTORY ===")
    print(response.message)

    # Print tools used
    if response.tools_used:
        print("\n=== TOOLS USED ===")
        for tool in response.tools_used:
            print(f" - {tool['tool']}: {tool['arguments']}")

    await agent.cleanup()


async def run_web_search_example():
    """Run an example using web search capability."""

    logger.info("Initializing ChatbotAgent...")
    agent = ChatbotAgent()

    # Create a request that requires web search
    request = ChatbotRequest(
        message="Please search the web for information about recent developments in understanding the Dead Sea Scrolls and how they relate to Biblical studies."
    )

    # Process the request
    logger.info("Sending request requiring web search...")
    response = await agent.execute(request)

    # Print the response
    print("\n=== RESPONSE WITH WEB SEARCH ===")
    print(response.message)

    # Print tools used
    if response.tools_used:
        print("\n=== TOOLS USED ===")
        for tool in response.tools_used:
            print(f" - {tool['tool']}: {tool['arguments']}")

    await agent.cleanup()


async def run_multi_tool_example():
    """Run an example using multiple tools."""

    logger.info("Initializing ChatbotAgent with debug mode...")
    agent = ChatbotAgent()

    # Create a request that requires multiple tools
    request = ChatbotRequest(
        message="Can you create a prayer for someone dealing with anxiety? Also, please provide some Bible verses about peace and include current psychological perspectives on managing anxiety."
    )

    # Process the request
    logger.info("Sending request requiring multiple tools...")
    response = await agent.execute(request)

    # Print the response
    print("\n=== RESPONSE WITH MULTIPLE TOOLS ===")
    print(response.message)

    # Print tools used with enhanced details
    if response.tools_used:
        print("\n=== TOOLS USED ===")
        for i, tool in enumerate(response.tools_used, 1):
            print(f"\nTool {i}: {tool['tool']}")
            for arg_name, arg_value in tool["arguments"].items():
                print(f"  - {arg_name}: {repr(arg_value)}")
        print(f"\nTotal tools used: {len(response.tools_used)}")
    else:
        print("\nNo tools were used in generating this response.")

    await agent.cleanup()


async def run_interactive_session():
    """Run an interactive session with the ChatbotAgent."""

    logger.info("Initializing ChatbotAgent...")
    agent = ChatbotAgent()

    print("\n=== COMFORTER CHATBOT INTERACTIVE SESSION ===")
    print("Type 'exit' or 'quit' to end the session.")

    conversation_history: List[Message] = []

    while True:
        # Get user input
        user_input = input("\nYou: ").strip()

        # Check if user wants to exit
        if user_input.lower() in ["exit", "quit"]:
            print("\nExiting session...")
            break

        # Create a request with conversation history
        request = ChatbotRequest(
            message=user_input, conversation_history=conversation_history
        )

        try:
            # Process the request
            response = await agent.execute(request)

            # Update conversation history
            conversation_history = response.conversation_history

            # Print the response
            print(f"\nComforter: {response.message}")

        except Exception as e:
            logger.error(f"Error processing request: {e}")
            print(
                f"\nComforter: I'm sorry, I encountered an error while processing your request. {str(e)}"
            )

    # Clean up resources
    await agent.cleanup()


async def main():
    """Main entry point."""

    print("=== CHATBOT AGENT EXAMPLES ===")
    print("1. Simple Example")
    print("2. Conversation Example")
    print("3. Web Search Example")
    print("4. Multi-Tool Example")
    print("5. Interactive Session")

    choice = input("\nSelect an example to run (1-5): ").strip()

    if choice == "1":
        await run_simple_example()
    elif choice == "2":
        await run_conversation_example()
    elif choice == "3":
        await run_web_search_example()
    elif choice == "4":
        await run_multi_tool_example()
    elif choice == "5":
        await run_interactive_session()
    else:
        print("Invalid choice. Exiting.")


if __name__ == "__main__":
    asyncio.run(main())
