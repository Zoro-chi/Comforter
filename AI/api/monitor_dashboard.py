#!/usr/bin/env python3
"""
Interactive Monitoring Dashboard

Real-time monitoring test and dashboard for the Comforter AI service.
Use this to test monitoring while the API is running.
"""

import asyncio
import time
import json
import requests
from datetime import datetime
import os
import sys

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from utils.monitoring import monitor, health_check


class MonitoringDashboard:
    """Interactive monitoring dashboard."""

    def __init__(self, api_base_url="http://localhost:8888"):
        self.api_base_url = api_base_url
        self.test_token = None

    def create_test_token(self):
        """Create a test JWT token for API calls."""
        try:
            from utils.auth import create_token

            self.test_token = create_token(
                {"user_id": "test_monitor", "username": "monitor_test"}
            )
            print("✅ Created test JWT token")
            return True
        except Exception as e:
            print(f"❌ Failed to create test token: {e}")
            return False

    def clear_screen(self):
        """Clear the terminal screen."""
        os.system("clear" if os.name == "posix" else "cls")

    async def test_api_endpoints(self):
        """Test API endpoints and generate monitoring data."""
        if not self.test_token:
            if not self.create_test_token():
                return

        headers = {
            "Authorization": f"Bearer {self.test_token}",
            "Content-Type": "application/json",
        }

        test_requests = [
            {
                "method": "GET",
                "url": f"{self.api_base_url}/health",
                "data": None,
                "name": "Health Check",
            },
            {
                "method": "POST",
                "url": f"{self.api_base_url}/ai/scripture/search",
                "data": {
                    "query": "love and peace",
                    "limit": 3,
                    "user_id": "test_monitor",
                },
                "name": "Scripture Search",
            },
            {
                "method": "POST",
                "url": f"{self.api_base_url}/ai/chat",
                "data": {
                    "message": "How can I find peace?",
                    "user_id": "test_monitor",
                    "conversation_id": "test_conversation",
                },
                "name": "Chat",
            },
            {
                "method": "GET",
                "url": f"{self.api_base_url}/ai/agents/status",
                "data": None,
                "name": "Agent Status",
            },
        ]

        print("🚀 Testing API endpoints...")
        for req in test_requests:
            try:
                print(f"   Testing {req['name']}...", end=" ")

                if req["method"] == "GET":
                    if req["name"] == "Health Check":
                        response = requests.get(req["url"], timeout=10)
                    else:
                        response = requests.get(req["url"], headers=headers, timeout=10)
                else:
                    response = requests.post(
                        req["url"], json=req["data"], headers=headers, timeout=10
                    )

                if response.status_code == 200:
                    print("✅")
                else:
                    print(f"❌ ({response.status_code})")

            except Exception as e:
                print(f"❌ ({e})")

            # Small delay between requests
            await asyncio.sleep(0.5)

    async def show_live_metrics(self):
        """Show live monitoring metrics."""
        while True:
            self.clear_screen()
            print("📊 COMFORTER AI - LIVE MONITORING DASHBOARD")
            print("=" * 60)
            print(f"Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
            print(f"API Base URL: {self.api_base_url}")
            print()

            # Health Check
            try:
                health = await health_check()
                status_color = (
                    "🟢"
                    if health["status"] == "healthy"
                    else "🟡" if health["status"] == "degraded" else "🔴"
                )
                print(f"System Health: {status_color} {health['status'].upper()}")

                metrics = health.get("metrics", {})
                print(f"Error Rate: {metrics.get('error_rate', 0):.1%}")
                print(f"Avg Duration: {metrics.get('average_duration', 0):.3f}s")
                print(f"Requests (1h): {metrics.get('total_requests_last_hour', 0)}")
                print()
            except Exception as e:
                print(f"❌ Health check failed: {e}")
                print()

            # Analytics Summary
            try:
                summary = monitor.get_analytics_summary(hours=1)
                if "message" not in summary:
                    print("📈 Analytics (Last Hour):")
                    print(f"   Total Requests: {summary.get('total_requests', 0)}")
                    print(
                        f"   Average Duration: {summary.get('average_duration_seconds', 0):.3f}s"
                    )
                    print(f"   Error Rate: {summary.get('error_rate', 0):.1%}")

                    # Status codes
                    status_dist = summary.get("status_code_distribution", {})
                    if status_dist:
                        print("   Status Codes:", end=" ")
                        for status, count in status_dist.items():
                            print(f"{status}:{count}", end=" ")
                        print()

                    # Agent types
                    agent_dist = summary.get("agent_type_distribution", {})
                    if agent_dist:
                        print("   Agent Usage:", end=" ")
                        for agent, count in list(agent_dist.items())[:3]:  # Top 3
                            print(f"{agent}:{count}", end=" ")
                        print()
                else:
                    print("📈 Analytics: No recent data")
                print()
            except Exception as e:
                print(f"❌ Analytics failed: {e}")
                print()

            # Top Endpoints
            try:
                top_endpoints = monitor.get_top_endpoints(limit=5, hours=1)
                if top_endpoints:
                    print("🔥 Top Endpoints:")
                    for i, endpoint in enumerate(top_endpoints[:3], 1):
                        print(
                            f"   {i}. {endpoint['endpoint']} ({endpoint['request_count']} requests)"
                        )
                else:
                    print("🔥 Top Endpoints: No data")
                print()
            except Exception as e:
                print(f"❌ Top endpoints failed: {e}")
                print()

            # Performance Trends
            try:
                trends = monitor.get_performance_trends(hours=1)
                if "message" not in trends:
                    print("⚡ Performance Trends:")
                    print(f"   Min: {trends.get('min_duration', 0):.3f}s")
                    print(f"   Avg: {trends.get('avg_duration', 0):.3f}s")
                    print(f"   Max: {trends.get('max_duration', 0):.3f}s")
                    print(f"   P95: {trends.get('p95_duration', 0):.3f}s")
                else:
                    print("⚡ Performance Trends: No data")
                print()
            except Exception as e:
                print(f"❌ Performance trends failed: {e}")
                print()

            print("Controls:")
            print("   Ctrl+C: Exit dashboard")
            print("   Data refreshes every 5 seconds")
            print()
            print("💡 Tip: Run API tests in another terminal to generate data:")
            print("   python test_monitoring.py")

            # Wait before next refresh
            await asyncio.sleep(5)

    async def run_monitoring_tests(self):
        """Run monitoring tests while showing results."""
        print("🧪 Running monitoring tests with live updates...")

        # Generate some test data
        await self.test_api_endpoints()

        # Show metrics
        print("\n📊 Current Metrics:")

        # Get Prometheus metrics sample
        try:
            metrics = monitor.get_metrics()
            lines = metrics.split("\n")
            request_lines = [
                line
                for line in lines
                if "ai_api_requests_total" in line and not line.startswith("#")
            ]
            if request_lines:
                print("   Sample Prometheus metrics:")
                for line in request_lines[:3]:
                    print(f"     {line}")
        except Exception as e:
            print(f"   ❌ Prometheus metrics error: {e}")

        # Analytics summary
        try:
            summary = monitor.get_analytics_summary(hours=1)
            if "message" not in summary:
                print(
                    f"\n   📈 Recent activity: {summary.get('total_requests', 0)} requests"
                )
                print(
                    f"   ⚡ Average response time: {summary.get('average_duration_seconds', 0):.3f}s"
                )
                print(f"   ❌ Error rate: {summary.get('error_rate', 0):.1%}")
        except Exception as e:
            print(f"   ❌ Analytics error: {e}")

    def show_token_optimization_dashboard(self):
        """Display token optimization metrics."""
        try:
            from utils.token_monitor import token_monitor

            print("\n🎯 TOKEN OPTIMIZATION DASHBOARD")
            print("=" * 60)

            # Real-time metrics
            metrics = token_monitor.get_realtime_metrics()
            if metrics.get("status") != "no_data":
                print(f"\n📊 TODAY'S METRICS:")
                print(f"   • Requests: {metrics.get('requests_today', 0):,}")
                print(f"   • Tokens Used: {metrics.get('tokens_today', 0):,}")
                print(f"   • Cost: ${metrics.get('cost_today', 0.0):.6f}")
                print(
                    f"   • Optimization Rate: {metrics.get('optimization_rate', 0.0):.1f}%"
                )
                print(f"   • Tokens Saved: {metrics.get('tokens_saved_today', 0):,}")
                print(f"   • Cost Saved: ${metrics.get('cost_saved_today', 0.0):.6f}")

                status = metrics.get("efficiency_status", "UNKNOWN")
                status_icon = {
                    "EXCELLENT": "🟢",
                    "GOOD": "🟡",
                    "NEEDS_OPTIMIZATION": "🔴",
                }.get(status, "⚪")
                print(f"   • Status: {status_icon} {status}")
            else:
                print("\n📊 No token usage data available for today")

            # Optimization report
            report = token_monitor.get_optimization_report()
            if "error" not in report:
                print(f"\n📈 WEEKLY OPTIMIZATION REPORT:")
                print(f"   • Total Requests: {report.get('total_requests', 0):,}")
                print(
                    f"   • Avg Tokens/Request: {report.get('avg_tokens_per_request', 0.0):.1f}"
                )
                print(
                    f"   • Optimization Rate: {report.get('optimization_rate', 0.0):.1f}%"
                )
                print(
                    f"   • Annual Savings Est.: ${report.get('annual_savings_estimate', 0.0):.2f}"
                )

            # Configuration status
            optimization_enabled = (
                os.environ.get("TOKEN_OPT_ENABLED", "false").lower() == "true"
            )
            monitoring_enabled = (
                os.environ.get("TOKEN_OPT_MONITORING", "false").lower() == "true"
            )

            print(f"\n⚙️  CONFIGURATION:")
            print(
                f"   • Optimization: {'✅ Enabled' if optimization_enabled else '❌ Disabled'}"
            )
            print(
                f"   • Monitoring: {'✅ Enabled' if monitoring_enabled else '❌ Disabled'}"
            )
            print(
                f"   • Max History: {os.environ.get('TOKEN_OPT_MAX_HISTORY', '6')} messages"
            )
            print(
                f"   • Max Length: {os.environ.get('TOKEN_OPT_MAX_LENGTH', '500')} chars"
            )
            print(
                f"   • Target Tokens: {os.environ.get('TOKEN_OPT_TARGET_TOKENS', '800')}"
            )
        except Exception as e:
            print(f"❌ Error displaying token dashboard: {e}")

    def show_pricing_info(self):
        """Display current Llama-4 Scout pricing information."""
        print("\n💰 LLAMA-4 SCOUT PRICING")
        print("=" * 40)
        print(
            f"   • Speed: {os.environ.get('TOKEN_OPT_TOKENS_PER_SECOND', '460')} tokens/sec"
        )
        print(
            f"   • Input: ${os.environ.get('TOKEN_OPT_INPUT_COST_PER_1M_TOKENS', '0.11')}/1M tokens"
        )
        print(
            f"   • Output: ${os.environ.get('TOKEN_OPT_OUTPUT_COST_PER_1M_TOKENS', '0.34')}/1M tokens"
        )
        print(
            f"   • Input Rate: {float(os.environ.get('TOKEN_OPT_INPUT_COST_PER_1M_TOKENS', '0.11')):,.0f}M tokens/$1"
        )
        print(
            f"   • Output Rate: {1/float(os.environ.get('TOKEN_OPT_OUTPUT_COST_PER_1M_TOKENS', '0.34')):,.1f}M tokens/$1"
        )


def print_menu():
    """Print the main menu."""
    print("\n🔧 MONITORING TEST MENU")
    print("=" * 40)
    print("1. Run comprehensive test suite")
    print("2. Show live monitoring dashboard")
    print("3. Test API endpoints (generate data)")
    print("4. Show current metrics snapshot")
    print("5. Test Prometheus metrics endpoint")
    print("6. Token optimization dashboard")
    print("7. Show pricing information")
    print("8. Exit")
    print()


async def main():
    """Main interactive monitoring test."""
    dashboard = MonitoringDashboard()

    print("🧪 COMFORTER AI MONITORING TESTER")
    print("=" * 50)

    while True:
        print_menu()
        try:
            choice = input("Select option (1-8): ").strip()

            if choice == "1":
                print("\n🏃 Running comprehensive test suite...")
                os.system("python test_monitoring.py")

            elif choice == "2":
                print("\n📊 Starting live dashboard (Ctrl+C to stop)...")
                try:
                    await dashboard.show_live_metrics()
                except KeyboardInterrupt:
                    print("\n👋 Dashboard stopped")

            elif choice == "3":
                print("\n🚀 Testing API endpoints...")
                await dashboard.run_monitoring_tests()

            elif choice == "4":
                print("\n📈 Current metrics snapshot:")

                # Health check
                try:
                    health = await health_check()
                    print(f"   System Status: {health['status']}")
                    metrics = health.get("metrics", {})
                    print(f"   Error Rate: {metrics.get('error_rate', 0):.1%}")
                    print(f"   Avg Duration: {metrics.get('average_duration', 0):.3f}s")
                except Exception as e:
                    print(f"   ❌ Health check error: {e}")

                # Request logs
                print(f"   Total Logged Requests: {len(monitor.request_logs)}")

                # Recent activity
                try:
                    summary = monitor.get_analytics_summary(hours=24)
                    if "message" not in summary:
                        print(f"   Requests (24h): {summary.get('total_requests', 0)}")
                except Exception as e:
                    print(f"   ❌ Analytics error: {e}")

            elif choice == "5":
                print("\n🔍 Testing Prometheus metrics endpoint...")
                try:
                    response = requests.get(
                        f"{dashboard.api_base_url}/metrics", timeout=10
                    )
                    if response.status_code == 200:
                        lines = response.text.split("\n")
                        metric_lines = [
                            line
                            for line in lines
                            if not line.startswith("#") and line.strip()
                        ]
                        print(f"   ✅ Metrics endpoint available")
                        print(f"   📊 Total metric lines: {len(metric_lines)}")
                        print("   Sample metrics:")
                        for line in metric_lines[:5]:
                            if line.strip():
                                print(f"     {line}")
                    else:
                        print(f"   ❌ Metrics endpoint error: {response.status_code}")
                except Exception as e:
                    print(f"   ❌ Connection error: {e}")
                    print("   💡 Make sure the API server is running on port 8888")

            elif choice == "6":
                dashboard.show_token_optimization_dashboard()

            elif choice == "7":
                dashboard.show_pricing_info()

            elif choice == "8":
                print("\n👋 Goodbye!")
                break

            else:
                print("❌ Invalid choice. Please select 1-8.")

        except KeyboardInterrupt:
            print("\n\n👋 Goodbye!")
            break
        except Exception as e:
            print(f"\n❌ Error: {e}")


if __name__ == "__main__":
    asyncio.run(main())
