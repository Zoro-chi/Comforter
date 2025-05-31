"""
Example usage of the OrchestratorAgent.

This script demonstrates how to use the OrchestratorAgent to coordinate
multiple specialized agents for various types of requests.
"""

import asyncio
import sys
import os

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from orchestratorAgent.orchestrator_agent import OrchestratorAgent, OrchestratorRequest


async def test_orchestrator():
    """Test the OrchestratorAgent with various types of requests"""

    print("🤖 Initializing OrchestratorAgent...")
    orchestrator = OrchestratorAgent()

    # Test requests covering different agent types
    test_requests = [
        {
            "name": "Scripture Search",
            "query": "Find verses about peace and comfort",
            "user_id": "test_user_1",
        },
        {
            "name": "Devotional Creation",
            "query": "Create a devotional about faith during difficult times",
            "user_id": "test_user_1",
        },
        {
            "name": "Prayer Request",
            "query": "Help me pray for healing for my family member",
            "user_id": "test_user_1",
        },
        {
            "name": "Commentary Request",
            "query": "Explain the meaning of John 3:16",
            "user_id": "test_user_1",
        },
        {
            "name": "Study Guide",
            "query": "Create a study guide on forgiveness",
            "user_id": "test_user_1",
        },
        {
            "name": "Web Search",
            "query": "What are current Christian perspectives on mental health?",
            "user_id": "test_user_1",
        },
        {
            "name": "Conversational",
            "query": "Hello! What can you help me with today?",
            "user_id": "test_user_1",
        },
        {
            "name": "Multi-Agent Request",
            "query": "I need verses about hope, a prayer for strength, and a devotional about perseverance",
            "user_id": "test_user_1",
        },
    ]

    for test in test_requests:
        print(f"\n{'='*60}")
        print(f"🧪 Testing: {test['name']}")
        print(f"📝 Query: {test['query']}")
        print(f"{'='*60}")

        try:
            # Create the request
            request = OrchestratorRequest(query=test["query"], user_id=test["user_id"])

            # Process the request
            response = await orchestrator.process(request)

            # Display results
            print(f"✅ Success: {response.success}")
            print(f"🎯 Detected Type: {response.detected_request_type}")
            print(f"📊 Confidence: {response.confidence_score:.2f}")
            print(f"🤖 Agents Used: {response.agents_used}")
            print(f"⏱️  Execution Time: {response.total_execution_time:.2f}s")

            if response.success:
                print(f"\n📋 Response Preview:")
                preview = (
                    response.response[:300] + "..."
                    if len(response.response) > 300
                    else response.response
                )
                print(preview)

                if response.scripture_references:
                    print(
                        f"\n📖 Scripture References: {', '.join(response.scripture_references[:3])}"
                    )

                if response.suggested_follow_ups:
                    print(f"\n💡 Follow-up Suggestions:")
                    for i, suggestion in enumerate(
                        response.suggested_follow_ups[:2], 1
                    ):
                        print(f"   {i}. {suggestion}")
            else:
                print(f"❌ Error: {response.error}")

        except Exception as e:
            print(f"❌ Exception: {str(e)}")

        # Small delay between tests
        await asyncio.sleep(1)

    # Cleanup
    await orchestrator.cleanup()
    print(f"\n🎉 Testing completed!")


async def test_classification():
    """Test the request classification system"""

    print("\n🔍 Testing Request Classification...")
    orchestrator = OrchestratorAgent()

    test_queries = [
        "Find John 3:16",
        "Create a devotional about love",
        "Explain what Romans 8:28 means",
        "Help me pray for my sick mother",
        "Make a study guide on the Lord's Prayer",
        "What do Christians think about climate change?",
        "Hello, how are you?",
        "I need verses about hope and prayers for strength",
    ]

    for query in test_queries:
        request = OrchestratorRequest(query=query)
        request_type, confidence = await orchestrator._classify_request(request)
        print(f"Query: '{query}'")
        print(f"  → Type: {request_type}, Confidence: {confidence:.2f}\n")

    await orchestrator.cleanup()


def main():
    """Main function to run the tests"""
    print("🚀 OrchestratorAgent Example and Testing")
    print("=" * 50)

    # Choose what to test
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "classify":
        asyncio.run(test_classification())
    else:
        asyncio.run(test_orchestrator())


if __name__ == "__main__":
    main()
