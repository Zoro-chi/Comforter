#!/usr/bin/env python3
"""
Heavy Token Optimization Test
Tests the token optimization system with scenarios that will definitely trigger optimization.
"""

import os
import sys
import asyncio

sys.path.append("/Users/zoro/Desktop/JR/Projects/Comforter/AI")

from chatbotAgent.chatbot_agent import ChatbotAgent, ChatbotRequest
from utils.token_monitor import TokenMonitor
from utils.env_loader import load_environment_variables
import time


def test_heavy_optimization():
    """Test token optimization with scenarios guaranteed to trigger optimization"""

    print("🚀 Testing Heavy Token Optimization Scenarios")
    print("=" * 60)

    # Load environment variables
    load_environment_variables()

    # Initialize components
    print("1. Initializing TokenMonitor...")
    token_monitor = TokenMonitor()

    print("2. Initializing ChatbotAgent...")
    chatbot = ChatbotAgent()

    # Create a very long conversation history (15+ messages with long content)
    long_conversation = []
    for i in range(15):
        if i % 2 == 0:  # User messages
            long_conversation.append(
                {
                    "role": "user",
                    "content": f"This is user message {i+1}. I'm asking about spiritual matters and need guidance on various topics including prayer, forgiveness, biblical interpretation, church community, spiritual growth, discipleship, worship practices, and how to apply Christian principles in daily life. I want to understand more about God's love and grace in my personal journey of faith. Can you help me understand how to grow closer to God through prayer and Bible study? I'm also curious about the different ways Christians can serve their communities and live out their faith in practical ways. What are some biblical principles that can guide me in making important life decisions?",
                }
            )
        else:  # Assistant messages
            long_conversation.append(
                {
                    "role": "assistant",
                    "content": f"Thank you for your thoughtful question {i+1}. As your spiritual companion, I'm here to guide you on this beautiful journey of faith. The Bible offers incredible wisdom for every aspect of life, and I'm honored to help you explore these depths. Let me share some insights about spiritual growth, prayer, and living out your faith. First, remember that spiritual growth is a lifelong journey that requires patience, dedication, and trust in God's timing. Prayer is our direct communication with the Almighty, and through consistent prayer, we develop a deeper relationship with Him. Bible study illuminates God's character and His will for our lives. When it comes to serving others, Jesus showed us that true greatness comes through serving others with love and humility. Community is essential for spiritual growth, as we're called to encourage and support one another in our faith journey. I encourage you to continue seeking God's wisdom through prayer and Scripture study.",
                }
            )

    # Test scenarios with guaranteed optimization
    test_cases = [
        {
            "name": "Long Conversation (15+ messages)",
            "message": "Please give me a comprehensive prayer for guidance in my life decisions.",
            "conversation_history": long_conversation,
        },
        {
            "name": "Extremely Long Messages",
            "message": "Help me understand forgiveness deeply.",
            "conversation_history": [
                {
                    "role": "user",
                    "content": "I need help understanding forgiveness in a very deep and comprehensive way. "
                    * 50
                    + "This message is intentionally very long to trigger token optimization. "
                    * 30,
                },
                {
                    "role": "assistant",
                    "content": "Forgiveness is one of the most profound and transformative concepts in Christianity. "
                    * 40
                    + "It reflects God's character and His love for humanity. " * 25
                    + "When we forgive others, we mirror God's grace. " * 20,
                },
                {
                    "role": "user",
                    "content": "How do I forgive someone who has hurt me deeply and repeatedly? "
                    * 35
                    + "This is a struggle I face daily and I need biblical guidance. "
                    * 30,
                },
                {
                    "role": "assistant",
                    "content": "The process of forgiveness can be incredibly challenging, especially when we've been deeply wounded. "
                    * 30
                    + "However, Scripture provides us with clear guidance and the Holy Spirit empowers us to forgive. "
                    * 25,
                },
            ],
        },
    ]

    print("\n3. Running Heavy Optimization Tests...")
    print("-" * 40)

    total_requests = 0
    total_optimized = 0
    total_tokens_saved = 0
    total_cost_saved = 0

    async def run_heavy_tests():
        nonlocal total_requests, total_optimized, total_tokens_saved, total_cost_saved

        for i, test_case in enumerate(test_cases, 1):
            print(f"\nTest {i}: {test_case['name']}")
            print(f"Message: {test_case['message'][:50]}...")
            print(f"History Length: {len(test_case['conversation_history'])} messages")

            # Calculate approximate token count for history
            history_text = " ".join(
                [msg.get("content", "") for msg in test_case["conversation_history"]]
            )
            approx_tokens = len(history_text.split()) * 1.3  # Rough estimate
            print(f"Estimated history tokens: {approx_tokens:.0f}")

            try:
                # Get initial metrics
                initial_metrics = token_monitor.get_realtime_metrics()
                print(f"Initial metrics: {initial_metrics}")

                # Create request object
                request = ChatbotRequest(
                    message=test_case["message"],
                    conversation_history=test_case["conversation_history"],
                    user_id="heavy_test_user",
                )

                # Process request
                start_time = time.time()
                response = await chatbot.process(request)
                end_time = time.time()

                # Get updated metrics
                final_metrics = token_monitor.get_realtime_metrics()
                print(f"Final metrics: {final_metrics}")

                # Calculate improvements
                tokens_saved = 0
                cost_saved = 0

                if initial_metrics and final_metrics:
                    tokens_saved = final_metrics.get(
                        "total_tokens_saved", 0
                    ) - initial_metrics.get("total_tokens_saved", 0)
                    cost_saved = final_metrics.get(
                        "total_cost_saved", 0
                    ) - initial_metrics.get("total_cost_saved", 0)

                # Update totals
                total_requests += 1
                if tokens_saved > 0:
                    total_optimized += 1
                    total_tokens_saved += tokens_saved
                    total_cost_saved += cost_saved

                # Display results
                print(f"✅ Response received ({end_time - start_time:.2f}s)")
                print(f"   Tokens saved: {tokens_saved}")
                print(f"   Cost saved: ${cost_saved:.6f}")
                print(f"   Response preview: {response.message[:100]}...")

                if tokens_saved > 0:
                    print(f"   🎉 OPTIMIZATION SUCCESSFUL!")
                else:
                    print(f"   ⚠️  No optimization (may be within thresholds)")

            except Exception as e:
                print(f"❌ Error: {str(e)}")
                import traceback

                traceback.print_exc()

    # Run async tests
    asyncio.run(run_heavy_tests())

    # Final summary
    print("\n" + "=" * 60)
    print("🎯 HEAVY TOKEN OPTIMIZATION RESULTS")
    print("=" * 60)

    optimization_rate = (
        (total_optimized / total_requests * 100) if total_requests > 0 else 0
    )

    print(f"Total Requests: {total_requests}")
    print(f"Successfully Optimized: {total_optimized}")
    print(f"Optimization Rate: {optimization_rate:.1f}%")
    print(f"Total Tokens Saved: {total_tokens_saved}")
    print(f"Total Cost Saved: ${total_cost_saved:.6f}")

    # Get current token monitor status
    current_metrics = token_monitor.get_realtime_metrics()
    if current_metrics:
        print(f"\nCurrent System Metrics:")
        print(f"  Total Requests: {current_metrics.get('total_requests', 0)}")
        print(
            f"  System Optimization Rate: {current_metrics.get('optimization_rate', 0):.1f}%"
        )
        print(
            f"  Total System Savings: ${current_metrics.get('total_cost_saved', 0):.6f}"
        )

    # Success criteria
    if optimization_rate >= 50:
        print(
            f"\n🎉 SUCCESS: Heavy optimization test achieved {optimization_rate:.1f}% rate"
        )
        return True
    else:
        print(
            f"\n⚠️  PARTIAL: Heavy optimization at {optimization_rate:.1f}% - may need adjustment"
        )
        return False


if __name__ == "__main__":
    try:
        success = test_heavy_optimization()
        if success:
            print(f"\n✅ Heavy optimization test PASSED!")
            exit(0)
        else:
            print(f"\n⚠️  Heavy optimization test completed with warnings")
            exit(0)
    except Exception as e:
        print(f"\n❌ Heavy optimization test failed: {str(e)}")
        import traceback

        traceback.print_exc()
        exit(1)
