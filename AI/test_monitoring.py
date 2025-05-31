#!/usr/bin/env python3
"""
Comprehensive Test Suite for Monitoring System

This script tests all aspects of the monitoring.py module including:
- Request logging and metrics
- Performance tracking
- Error monitoring
- Analytics and reporting
- Health checks
- Prometheus metrics
"""

import asyncio
import time
import json
import random
import statistics
from typing import Dict, Any, List
from datetime import datetime, timezone
from utils.monitoring import (
    monitor,
    PerformanceMonitor,
    RequestTracker,
    health_check,
    REQUEST_COUNT,
    REQUEST_DURATION,
    AI_RESPONSE_TIME,
    ERROR_COUNT,
    CACHE_HITS,
    CACHE_MISSES,
    RATE_LIMIT_HITS,
)


class MonitoringTester:
    """Comprehensive monitoring system tester."""

    def __init__(self):
        self.test_results = []
        self.performance_monitor = PerformanceMonitor()

    def log_test_result(self, test_name: str, passed: bool, details: str = ""):
        """Log test results."""
        status = "✅ PASS" if passed else "❌ FAIL"
        self.test_results.append(
            {
                "test": test_name,
                "passed": passed,
                "details": details,
                "timestamp": datetime.now().isoformat(),
            }
        )
        print(f"{status} {test_name}")
        if details:
            print(f"   Details: {details}")

    def test_basic_request_logging(self):
        """Test basic request logging functionality."""
        print("\n🧪 Testing Basic Request Logging...")

        try:
            # Clear existing logs
            monitor.request_logs.clear()

            # Log some test requests
            test_requests = [
                ("GET", "/health", 200, 0.1, "user1", "free", "health_check"),
                ("POST", "/ai/chat", 200, 0.5, "user2", "premium", "chatbot"),
                (
                    "POST",
                    "/ai/scripture/search",
                    200,
                    0.3,
                    "user1",
                    "free",
                    "scripture_search",
                ),
                (
                    "POST",
                    "/ai/chat",
                    500,
                    1.2,
                    "user3",
                    "free",
                    "chatbot",
                    "Internal Error",
                ),
            ]

            for request in test_requests:
                monitor.log_request(*request)

            # Verify logs were recorded
            assert (
                len(monitor.request_logs) == 4
            ), f"Expected 4 logs, got {len(monitor.request_logs)}"

            # Check log structure
            log = monitor.request_logs[0]
            required_fields = [
                "timestamp",
                "method",
                "endpoint",
                "status_code",
                "duration",
                "user_id",
            ]
            for field in required_fields:
                assert field in log, f"Missing field: {field}"

            self.log_test_result(
                "Basic Request Logging",
                True,
                f"Successfully logged {len(test_requests)} requests",
            )

        except Exception as e:
            self.log_test_result("Basic Request Logging", False, str(e))

    def test_ai_response_time_tracking(self):
        """Test AI agent response time tracking."""
        print("\n🧪 Testing AI Response Time Tracking...")

        try:
            # Test different agent types
            agents = [
                "chatbot",
                "scripture_search",
                "devotional",
                "prayer",
                "commentary",
            ]
            request_types = ["search", "generate", "analyze", "chat"]

            for agent in agents:
                for req_type in request_types:
                    duration = random.uniform(0.1, 2.0)
                    monitor.log_ai_response_time(agent, req_type, duration)

            self.log_test_result(
                "AI Response Time Tracking",
                True,
                f"Tracked response times for {len(agents)} agents",
            )

        except Exception as e:
            self.log_test_result("AI Response Time Tracking", False, str(e))

    def test_cache_event_logging(self):
        """Test cache hit/miss logging."""
        print("\n🧪 Testing Cache Event Logging...")

        try:
            cache_types = ["scripture_cache", "user_profile_cache", "embedding_cache"]

            for cache_type in cache_types:
                # Log hits and misses
                monitor.log_cache_event(cache_type, True)  # Hit
                monitor.log_cache_event(cache_type, False)  # Miss
                monitor.log_cache_event(cache_type, True)  # Another hit

            self.log_test_result(
                "Cache Event Logging",
                True,
                f"Logged cache events for {len(cache_types)} cache types",
            )

        except Exception as e:
            self.log_test_result("Cache Event Logging", False, str(e))

    def test_error_logging(self):
        """Test error logging functionality."""
        print("\n🧪 Testing Error Logging...")

        try:
            error_scenarios = [
                ("ValidationError", "/ai/chat", "chatbot", "Invalid input format"),
                (
                    "TimeoutError",
                    "/ai/scripture/search",
                    "scripture_search",
                    "Agent timeout",
                ),
                (
                    "AuthenticationError",
                    "/ai/devotionals/generate",
                    "devotional",
                    "Invalid token",
                ),
                (
                    "RateLimitError",
                    "/ai/prayer/generate",
                    "prayer",
                    "Rate limit exceeded",
                ),
            ]

            for error_type, endpoint, agent_type, details in error_scenarios:
                monitor.log_error(error_type, endpoint, agent_type, details)

            self.log_test_result(
                "Error Logging",
                True,
                f"Logged {len(error_scenarios)} different error types",
            )

        except Exception as e:
            self.log_test_result("Error Logging", False, str(e))

    def test_rate_limit_logging(self):
        """Test rate limit violation logging."""
        print("\n🧪 Testing Rate Limit Logging...")

        try:
            endpoints = ["/ai/chat", "/ai/scripture/search", "/ai/devotionals/generate"]
            user_tiers = ["free", "premium", "enterprise"]

            for endpoint in endpoints:
                for tier in user_tiers:
                    monitor.log_rate_limit_hit(endpoint, tier)

            self.log_test_result(
                "Rate Limit Logging",
                True,
                f"Logged rate limit hits for {len(endpoints)} endpoints",
            )

        except Exception as e:
            self.log_test_result("Rate Limit Logging", False, str(e))

    def test_request_tracker_context_manager(self):
        """Test RequestTracker context manager."""
        print("\n🧪 Testing RequestTracker Context Manager...")

        try:
            # Test normal execution
            with RequestTracker("chatbot", "conversation", "user123") as tracker:
                time.sleep(0.1)  # Simulate processing time

            # Test with exception
            try:
                with RequestTracker("scripture_search", "search", "user456") as tracker:
                    raise ValueError("Test error")
            except ValueError:
                pass  # Expected

            self.log_test_result(
                "RequestTracker Context Manager",
                True,
                "Successfully tracked requests with and without errors",
            )

        except Exception as e:
            self.log_test_result("RequestTracker Context Manager", False, str(e))

    async def test_health_check(self):
        """Test health check functionality."""
        print("\n🧪 Testing Health Check...")

        try:
            # Generate some test data first
            self.generate_test_metrics_data()

            # Perform health check
            health_result = await health_check()

            # Verify health check structure
            required_fields = ["status", "timestamp", "metrics", "services"]
            for field in required_fields:
                assert field in health_result, f"Missing field in health check: {field}"

            # Check metrics structure
            metrics = health_result["metrics"]
            metric_fields = [
                "error_rate",
                "average_duration",
                "total_requests_last_hour",
            ]
            for field in metric_fields:
                assert field in metrics, f"Missing metric: {field}"

            # Check services structure
            services = health_result["services"]
            expected_services = ["ai_orchestrator", "rate_limiter", "websocket_manager"]
            for service in expected_services:
                assert service in services, f"Missing service: {service}"

            self.log_test_result(
                "Health Check", True, f"Status: {health_result['status']}"
            )

        except Exception as e:
            self.log_test_result("Health Check", False, str(e))

    def test_analytics_summary(self):
        """Test analytics summary generation."""
        print("\n🧪 Testing Analytics Summary...")

        try:
            # Generate test data
            self.generate_test_metrics_data()

            # Get analytics summary
            summary = monitor.get_analytics_summary(hours=1)

            # Verify summary structure
            if "message" not in summary:  # Should have data
                required_fields = [
                    "time_period_hours",
                    "total_requests",
                    "average_duration_seconds",
                    "error_rate",
                    "status_code_distribution",
                    "agent_type_distribution",
                    "user_tier_distribution",
                    "generated_at",
                ]

                for field in required_fields:
                    assert (
                        field in summary
                    ), f"Missing field in analytics summary: {field}"

                # Verify data types
                assert isinstance(summary["total_requests"], int)
                assert isinstance(summary["average_duration_seconds"], (int, float))
                assert isinstance(summary["error_rate"], (int, float))
                assert isinstance(summary["status_code_distribution"], dict)

            self.log_test_result(
                "Analytics Summary",
                True,
                f"Generated summary with {summary.get('total_requests', 0)} requests",
            )

        except Exception as e:
            self.log_test_result("Analytics Summary", False, str(e))

    def test_top_endpoints(self):
        """Test top endpoints reporting."""
        print("\n🧪 Testing Top Endpoints Reporting...")

        try:
            # Generate test data
            self.generate_test_metrics_data()

            # Get top endpoints
            top_endpoints = monitor.get_top_endpoints(limit=5, hours=1)

            # Verify structure
            if top_endpoints:
                endpoint = top_endpoints[0]
                required_fields = ["endpoint", "request_count", "percentage"]
                for field in required_fields:
                    assert field in endpoint, f"Missing field in top endpoint: {field}"

            self.log_test_result(
                "Top Endpoints Reporting",
                True,
                f"Found {len(top_endpoints)} top endpoints",
            )

        except Exception as e:
            self.log_test_result("Top Endpoints Reporting", False, str(e))

    def test_performance_trends(self):
        """Test performance trends analysis."""
        print("\n🧪 Testing Performance Trends Analysis...")

        try:
            # Generate test data
            self.generate_test_metrics_data()

            # Get performance trends
            trends = monitor.get_performance_trends(hours=1)

            # Verify structure
            if "message" not in trends:  # Should have data
                required_fields = [
                    "min_duration",
                    "max_duration",
                    "avg_duration",
                    "median_duration",
                    "p95_duration",
                    "p99_duration",
                    "total_requests",
                ]

                for field in required_fields:
                    assert (
                        field in trends
                    ), f"Missing field in performance trends: {field}"

                # Verify logical relationships
                assert (
                    trends["min_duration"]
                    <= trends["avg_duration"]
                    <= trends["max_duration"]
                )
                assert (
                    trends["median_duration"]
                    <= trends["p95_duration"]
                    <= trends["p99_duration"]
                )

            self.log_test_result(
                "Performance Trends Analysis",
                True,
                f"Analyzed {trends.get('total_requests', 0)} requests",
            )

        except Exception as e:
            self.log_test_result("Performance Trends Analysis", False, str(e))

    def test_prometheus_metrics(self):
        """Test Prometheus metrics generation."""
        print("\n🧪 Testing Prometheus Metrics...")

        try:
            # Generate some metrics
            self.generate_test_metrics_data()

            # Get Prometheus metrics
            metrics_data = monitor.get_metrics()

            # Convert bytes to string if needed
            if isinstance(metrics_data, bytes):
                metrics_text = metrics_data.decode("utf-8")
            else:
                metrics_text = str(metrics_data)

            # Verify it's not empty
            assert len(metrics_text) > 0, "Metrics should not be empty"

            # Check for some expected metric names
            expected_metrics = [
                "ai_api_requests_total",
                "ai_api_request_duration_seconds",
                "ai_agent_response_time_seconds",
            ]

            for metric in expected_metrics:
                assert metric in metrics_text, f"Missing metric: {metric}"

            self.log_test_result(
                "Prometheus Metrics",
                True,
                f"Generated {len(metrics_text)} characters of metrics",
            )

        except Exception as e:
            self.log_test_result("Prometheus Metrics", False, str(e))

    def test_websocket_connection_tracking(self):
        """Test WebSocket connection tracking."""
        print("\n🧪 Testing WebSocket Connection Tracking...")

        try:
            # Test connection count updates
            initial_count = 0
            monitor.update_active_connections(initial_count)

            # Simulate connections
            for count in [1, 5, 10, 3, 0]:
                monitor.update_active_connections(count)

            self.log_test_result(
                "WebSocket Connection Tracking",
                True,
                "Successfully tracked connection count changes",
            )

        except Exception as e:
            self.log_test_result("WebSocket Connection Tracking", False, str(e))

    def test_log_trimming(self):
        """Test automatic log trimming functionality."""
        print("\n🧪 Testing Log Trimming...")

        try:
            # Set a small max_log_entries for testing
            original_max = monitor.max_log_entries
            monitor.max_log_entries = 5

            # Clear existing logs
            monitor.request_logs.clear()

            # Add more logs than the limit
            for i in range(10):
                monitor.log_request(
                    method="GET",
                    endpoint=f"/test/{i}",
                    status_code=200,
                    duration=0.1,
                    user_id=f"user{i}",
                )

            # Verify trimming occurred
            assert (
                len(monitor.request_logs) == 5
            ), f"Expected 5 logs after trimming, got {len(monitor.request_logs)}"

            # Verify we kept the most recent logs
            last_log = monitor.request_logs[-1]
            assert (
                "/test/9" in last_log["endpoint"]
            ), "Should have kept the most recent log"

            # Restore original max
            monitor.max_log_entries = original_max

            self.log_test_result(
                "Log Trimming", True, "Successfully trimmed logs to maintain limit"
            )

        except Exception as e:
            monitor.max_log_entries = original_max  # Restore even on failure
            self.log_test_result("Log Trimming", False, str(e))

    def generate_test_metrics_data(self):
        """Generate realistic test data for analytics."""
        # Clear existing logs
        monitor.request_logs.clear()

        # Generate realistic request patterns
        endpoints = [
            "/ai/chat",
            "/ai/scripture/search",
            "/ai/devotionals/generate",
            "/ai/prayers/generate",
            "/ai/commentary/generate",
            "/health",
        ]

        user_tiers = ["free", "premium", "enterprise"]
        agent_types = [
            "chatbot",
            "scripture_search",
            "devotional",
            "prayer",
            "commentary",
            "health_check",
        ]
        status_codes = [200, 200, 200, 200, 400, 500]  # Mostly successful

        # Generate 50 test requests
        for i in range(50):
            endpoint = random.choice(endpoints)
            status_code = random.choice(status_codes)
            duration = random.uniform(0.05, 2.0)
            user_tier = random.choice(user_tiers)
            agent_type = random.choice(agent_types)
            error = "Test error" if status_code >= 400 else None

            monitor.log_request(
                method="POST" if "/ai/" in endpoint else "GET",
                endpoint=endpoint,
                status_code=status_code,
                duration=duration,
                user_id=f"user{i % 10}",
                user_tier=user_tier,
                agent_type=agent_type,
                error=error,
            )

    async def run_load_test(self, num_requests: int = 100, concurrent: bool = False):
        """Run a load test to generate metrics."""
        print(
            f"\n🚀 Running Load Test ({num_requests} requests, concurrent={concurrent})..."
        )

        async def make_request(request_id: int):
            """Simulate a single request."""
            endpoints = ["/ai/chat", "/ai/scripture/search", "/ai/devotionals/generate"]
            endpoint = random.choice(endpoints)

            with RequestTracker("load_test", "simulation", f"load_user_{request_id}"):
                # Simulate processing time
                await asyncio.sleep(random.uniform(0.1, 0.5))

                # Log the request
                monitor.log_request(
                    method="POST",
                    endpoint=endpoint,
                    status_code=200,
                    duration=random.uniform(0.1, 0.5),
                    user_id=f"load_user_{request_id}",
                    user_tier="free",
                    agent_type="load_test",
                )

        async def run_load():
            if concurrent:
                # Run requests concurrently
                tasks = [make_request(i) for i in range(num_requests)]
                await asyncio.gather(*tasks)
            else:
                # Run requests sequentially
                for i in range(num_requests):
                    await make_request(i)

        start_time = time.time()
        await run_load()
        duration = time.time() - start_time

        print(f"   Completed {num_requests} requests in {duration:.2f}s")
        print(f"   Rate: {num_requests / duration:.2f} requests/second")

    def print_summary(self):
        """Print test results summary."""
        print("\n" + "=" * 60)
        print("📊 MONITORING TEST RESULTS SUMMARY")
        print("=" * 60)

        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["passed"])
        failed_tests = total_tests - passed_tests

        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")

        if failed_tests > 0:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if not result["passed"]:
                    print(f"   - {result['test']}: {result['details']}")

        print("\n📈 Current Monitoring Status:")
        print(f"   Request Logs: {len(monitor.request_logs)}")

        # Show recent analytics
        try:
            summary = monitor.get_analytics_summary(hours=1)
            if "message" not in summary:
                print(f"   Total Requests (1h): {summary.get('total_requests', 0)}")
                print(
                    f"   Average Duration: {summary.get('average_duration_seconds', 0):.3f}s"
                )
                print(f"   Error Rate: {summary.get('error_rate', 0):.1%}")
        except Exception as e:
            print(f"   Analytics Error: {e}")


async def main():
    """Run all monitoring tests."""
    print("🧪 COMFORTER AI MONITORING SYSTEM TEST SUITE")
    print("=" * 60)

    tester = MonitoringTester()

    # Run all tests
    tester.test_basic_request_logging()
    tester.test_ai_response_time_tracking()
    tester.test_cache_event_logging()
    tester.test_error_logging()
    tester.test_rate_limit_logging()
    tester.test_request_tracker_context_manager()
    await tester.test_health_check()
    tester.test_analytics_summary()
    tester.test_top_endpoints()
    tester.test_performance_trends()
    tester.test_prometheus_metrics()
    tester.test_websocket_connection_tracking()
    tester.test_log_trimming()

    # Run load tests
    await tester.run_load_test(num_requests=50, concurrent=False)
    await tester.run_load_test(num_requests=25, concurrent=True)

    # Print summary
    tester.print_summary()

    print("\n🎉 Monitoring test suite completed!")
    print("\n💡 Next steps:")
    print("   1. Check Prometheus metrics at /metrics endpoint")
    print("   2. Monitor health endpoint: /health")
    print("   3. Review analytics in production logs")
    print("   4. Set up alerting based on error rates and performance")


if __name__ == "__main__":
    asyncio.run(main())
