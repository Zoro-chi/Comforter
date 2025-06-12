"""
Token Usage Monitoring Utility

Provides real-time token usage tracking, cost estimation, and optimization recommendations
for the Comforter AI system.
"""

import os
import json
import logging
import time
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional
from utils.redis import CacheManager

logger = logging.getLogger("comforter.token_monitor")


class TokenMonitor:
    """Monitors and tracks token usage across the application."""

    def __init__(self):
        self.cache = CacheManager(namespace="token_monitor")
        self.enabled = os.environ.get("TOKEN_OPT_MONITORING", "true").lower() == "true"

        # Llama-4 Scout pricing (per million tokens)
        self.input_cost_per_1m_tokens = float(
            os.environ.get("TOKEN_OPT_INPUT_COST_PER_1M_TOKENS", "0.11")
        )
        self.output_cost_per_1m_tokens = float(
            os.environ.get("TOKEN_OPT_OUTPUT_COST_PER_1M_TOKENS", "0.34")
        )
        self.tokens_per_second = float(
            os.environ.get("TOKEN_OPT_TOKENS_PER_SECOND", "460")
        )

        logger.info(
            f"TokenMonitor initialized - Input: ${self.input_cost_per_1m_tokens}/1M tokens, "
            f"Output: ${self.output_cost_per_1m_tokens}/1M tokens, Speed: {self.tokens_per_second} tokens/sec"
        )

    def log_usage(
        self,
        user_id: str,
        input_tokens: int,
        output_tokens: int,
        request_type: str = "chat",
        optimization_applied: bool = False,
        savings: Dict[str, Any] = None,
    ):
        """
        Log token usage for a specific request.

        Args:
            user_id: The user making the request
            input_tokens: Number of input tokens consumed
            output_tokens: Number of output tokens generated
            request_type: Type of request (chat, prayer, scripture_search, etc.)
            optimization_applied: Whether token optimization was applied
            savings: Optimization savings data if applicable
        """
        if not self.enabled:
            return

        total_tokens = input_tokens + output_tokens
        input_cost = (input_tokens / 1_000_000) * self.input_cost_per_1m_tokens
        output_cost = (output_tokens / 1_000_000) * self.output_cost_per_1m_tokens
        total_cost = input_cost + output_cost

        timestamp = datetime.now().isoformat()
        usage_record = {
            "timestamp": timestamp,
            "user_id": user_id,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "total_tokens": total_tokens,
            "request_type": request_type,
            "optimization_applied": optimization_applied,
            "input_cost": input_cost,
            "output_cost": output_cost,
            "total_cost": total_cost,
            "savings": savings,
        }

        # Store individual usage record
        record_key = f"usage:{timestamp}:{user_id}"
        self.cache.set(record_key, usage_record, ttl=86400 * 7)  # Keep for 7 days

        # Update daily aggregates
        self._update_daily_stats(usage_record)

        # Update user-specific stats
        self._update_user_stats(user_id, usage_record)

    def _update_daily_stats(self, usage_record: Dict[str, Any]):
        """Update daily aggregated statistics."""
        today = datetime.now().strftime("%Y-%m-%d")
        daily_key = f"daily_stats:{today}"

        daily_stats = self.cache.get(daily_key) or {
            "date": today,
            "total_requests": 0,
            "total_input_tokens": 0,
            "total_output_tokens": 0,
            "total_tokens": 0,
            "total_cost": 0.0,
            "optimized_requests": 0,
            "tokens_saved": 0,
            "cost_saved": 0.0,
            "request_types": {},
        }

        daily_stats["total_requests"] += 1
        daily_stats["total_input_tokens"] += usage_record["input_tokens"]
        daily_stats["total_output_tokens"] += usage_record["output_tokens"]
        daily_stats["total_tokens"] += usage_record["total_tokens"]
        daily_stats["total_cost"] += usage_record["total_cost"]

        if usage_record["optimization_applied"]:
            daily_stats["optimized_requests"] += 1
            if usage_record["savings"]:
                daily_stats["tokens_saved"] += usage_record["savings"].get(
                    "tokens_saved", 0
                )
                daily_stats["cost_saved"] += usage_record["savings"].get(
                    "cost_savings", 0.0
                )

        # Track by request type
        req_type = usage_record["request_type"]
        if req_type not in daily_stats["request_types"]:
            daily_stats["request_types"][req_type] = {
                "count": 0,
                "tokens": 0,
                "cost": 0.0,
            }
        daily_stats["request_types"][req_type]["count"] += 1
        daily_stats["request_types"][req_type]["tokens"] += usage_record["total_tokens"]
        daily_stats["request_types"][req_type]["cost"] += usage_record["total_cost"]

        self.cache.set(daily_key, daily_stats, ttl=86400 * 30)  # Keep for 30 days

    def _update_user_stats(self, user_id: str, usage_record: Dict[str, Any]):
        """Update user-specific statistics."""
        user_key = f"user_stats:{user_id}"

        user_stats = self.cache.get(user_key) or {
            "user_id": user_id,
            "total_requests": 0,
            "total_tokens": 0,
            "total_cost": 0.0,
            "first_request": usage_record["timestamp"],
            "last_request": usage_record["timestamp"],
            "optimization_savings": 0.0,
        }

        user_stats["total_requests"] += 1
        user_stats["total_tokens"] += usage_record["total_tokens"]
        user_stats["total_cost"] += usage_record["total_cost"]
        user_stats["last_request"] = usage_record["timestamp"]

        if usage_record["optimization_applied"] and usage_record["savings"]:
            user_stats["optimization_savings"] += usage_record["savings"].get(
                "cost_savings", 0.0
            )

        self.cache.set(user_key, user_stats, ttl=86400 * 90)  # Keep for 90 days

    def get_daily_summary(self, date: str = None) -> Dict[str, Any]:
        """Get daily usage summary."""
        if not date:
            date = datetime.now().strftime("%Y-%m-%d")

        daily_key = f"daily_stats:{date}"
        return self.cache.get(daily_key) or {"error": "No data for this date"}

    def get_user_summary(self, user_id: str) -> Dict[str, Any]:
        """Get user usage summary."""
        user_key = f"user_stats:{user_id}"
        return self.cache.get(user_key) or {"error": "No data for this user"}

    def get_weekly_trend(self) -> List[Dict[str, Any]]:
        """Get weekly usage trend."""
        trend = []
        for i in range(7):
            date = (datetime.now() - timedelta(days=i)).strftime("%Y-%m-%d")
            daily_data = self.get_daily_summary(date)
            if "error" not in daily_data:
                trend.append(daily_data)
        return trend

    def get_optimization_report(self) -> Dict[str, Any]:
        """Generate optimization effectiveness report."""
        weekly_data = self.get_weekly_trend()

        if not weekly_data:
            return {"error": "Insufficient data for report"}

        total_requests = sum(day.get("total_requests", 0) for day in weekly_data)
        total_tokens = sum(day.get("total_tokens", 0) for day in weekly_data)
        total_optimized = sum(day.get("optimized_requests", 0) for day in weekly_data)
        total_saved_tokens = sum(day.get("tokens_saved", 0) for day in weekly_data)
        total_cost_saved = sum(day.get("cost_saved", 0.0) for day in weekly_data)

        optimization_rate = (
            (total_optimized / total_requests * 100) if total_requests > 0 else 0
        )
        avg_tokens_per_request = (
            total_tokens / total_requests if total_requests > 0 else 0
        )

        # Estimate annual savings
        annual_requests = total_requests * 52 / 7  # Weekly to annual
        annual_savings = total_cost_saved * 52 / 7

        return {
            "period": "Last 7 days",
            "total_requests": total_requests,
            "total_tokens": total_tokens,
            "optimization_rate": round(optimization_rate, 1),
            "avg_tokens_per_request": round(avg_tokens_per_request, 1),
            "total_saved_tokens": total_saved_tokens,
            "total_cost_saved": round(total_cost_saved, 6),
            "annual_savings_estimate": round(annual_savings, 2),
            "efficiency_status": self._get_efficiency_status(avg_tokens_per_request),
        }

    def _get_efficiency_status(self, avg_tokens: float) -> str:
        """Determine efficiency status based on average token usage."""
        target_tokens = int(os.environ.get("TOKEN_OPT_TARGET_TOKENS", "800"))
        warning_tokens = int(os.environ.get("TOKEN_OPT_WARNING_TOKENS", "1200"))

        if avg_tokens <= target_tokens:
            return "EXCELLENT"
        elif avg_tokens <= warning_tokens:
            return "GOOD"
        else:
            return "NEEDS_OPTIMIZATION"

    def calculate_cost_savings(
        self,
        original_input_tokens: int,
        original_output_tokens: int,
        optimized_input_tokens: int,
        optimized_output_tokens: int,
    ) -> Dict[str, Any]:
        """
        Calculate cost savings from token optimization.

        Args:
            original_input_tokens: Original input token count
            original_output_tokens: Original output token count
            optimized_input_tokens: Optimized input token count
            optimized_output_tokens: Optimized output token count

        Returns:
            Dictionary with cost savings data
        """
        original_input_cost = (
            original_input_tokens / 1_000_000
        ) * self.input_cost_per_1m_tokens
        original_output_cost = (
            original_output_tokens / 1_000_000
        ) * self.output_cost_per_1m_tokens
        original_total_cost = original_input_cost + original_output_cost

        optimized_input_cost = (
            optimized_input_tokens / 1_000_000
        ) * self.input_cost_per_1m_tokens
        optimized_output_cost = (
            optimized_output_tokens / 1_000_000
        ) * self.output_cost_per_1m_tokens
        optimized_total_cost = optimized_input_cost + optimized_output_cost

        cost_savings = original_total_cost - optimized_total_cost
        cost_savings_percent = (
            (cost_savings / original_total_cost * 100) if original_total_cost > 0 else 0
        )

        tokens_saved = (original_input_tokens + original_output_tokens) - (
            optimized_input_tokens + optimized_output_tokens
        )
        tokens_saved_percent = (
            (tokens_saved / (original_input_tokens + original_output_tokens) * 100)
            if (original_input_tokens + original_output_tokens) > 0
            else 0
        )

        return {
            "original_input_tokens": original_input_tokens,
            "original_output_tokens": original_output_tokens,
            "original_total_tokens": original_input_tokens + original_output_tokens,
            "original_total_cost": original_total_cost,
            "optimized_input_tokens": optimized_input_tokens,
            "optimized_output_tokens": optimized_output_tokens,
            "optimized_total_tokens": optimized_input_tokens + optimized_output_tokens,
            "optimized_total_cost": optimized_total_cost,
            "tokens_saved": tokens_saved,
            "tokens_saved_percent": round(tokens_saved_percent, 1),
            "cost_savings": cost_savings,
            "cost_savings_percent": round(cost_savings_percent, 1),
        }

    def get_realtime_metrics(self) -> Dict[str, Any]:
        """Get real-time token usage metrics."""
        today = datetime.now().strftime("%Y-%m-%d")
        daily_stats = self.get_daily_summary(today)

        if "error" in daily_stats:
            return {
                "status": "no_data",
                "requests_today": 0,
                "tokens_today": 0,
                "cost_today": 0.0,
                "optimization_rate": 0.0,
            }

        optimization_rate = (
            daily_stats.get("optimized_requests", 0)
            / max(daily_stats.get("total_requests", 1), 1)
            * 100
        )

        return {
            "status": "active",
            "requests_today": daily_stats.get("total_requests", 0),
            "tokens_today": daily_stats.get("total_tokens", 0),
            "cost_today": round(daily_stats.get("total_cost", 0.0), 6),
            "optimization_rate": round(optimization_rate, 1),
            "tokens_saved_today": daily_stats.get("tokens_saved", 0),
            "cost_saved_today": round(daily_stats.get("cost_saved", 0.0), 6),
            "efficiency_status": self._get_efficiency_status(
                daily_stats.get("total_tokens", 0)
                / max(daily_stats.get("total_requests", 1), 1)
            ),
        }


# Global token monitor instance
token_monitor = TokenMonitor()
