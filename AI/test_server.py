#!/usr/bin/env python3
"""
Test script to verify the FastAPI AI service can start up correctly.
"""

import asyncio
import json
import time
from pathlib import Path

# Add project root to path
import sys

sys.path.insert(0, str(Path(__file__).parent))

from api.main import app
from utils.monitoring import health_check
from utils.rate_limiter import RateLimiter


async def test_startup():
    """Test that all components can initialize properly."""
    print("🚀 Testing AI service startup...")

    try:
        # Test rate limiter initialization (without Redis)
        print("✅ Testing rate limiter...")
        rate_limiter = RateLimiter()
        print("   Rate limiter initialized successfully")

        # Test monitoring health check
        print("✅ Testing monitoring system...")
        health_status = await health_check()
        print(f"   Health check status: {health_status}")

        # Test app creation
        print("✅ Testing FastAPI app...")
        print(f"   App title: {app.title}")
        print(f"   App version: {app.version}")
        print(f"   Number of routes: {len(app.routes)}")

        # List all available endpoints
        print("\n📋 Available endpoints:")
        for route in app.routes:
            if hasattr(route, "methods") and hasattr(route, "path"):
                methods = list(route.methods) if route.methods else ["GET"]
                print(f"   {', '.join(methods)} {route.path}")

        print("\n✅ All components initialized successfully!")
        print("🎉 FastAPI AI service is ready to start!")

        return True

    except Exception as e:
        print(f"❌ Error during startup test: {e}")
        import traceback

        traceback.print_exc()
        return False


def test_environment():
    """Test environment configuration."""
    print("\n🔧 Testing environment configuration...")

    # Check for required environment variables
    import os

    required_vars = ["OPENAI_API_KEY", "GROQ_API_KEY", "REDIS_URL", "SECRET_KEY"]

    missing_vars = []
    for var in required_vars:
        if not os.getenv(var):
            missing_vars.append(var)

    if missing_vars:
        print(f"⚠️  Missing environment variables: {', '.join(missing_vars)}")
        print("   These can be set in a .env file or environment")
    else:
        print("✅ All required environment variables are set")

    return len(missing_vars) == 0


def create_sample_env():
    """Create a sample .env file if it doesn't exist."""
    env_path = Path(".env")
    if not env_path.exists():
        print("\n📝 Creating sample .env file...")
        sample_env = """# AI Service Configuration
OPENAI_API_KEY=your_openai_api_key_here
GROQ_API_KEY=your_groq_api_key_here

# Database
REDIS_URL=redis://localhost:6379/0

# Security
SECRET_KEY=your_secret_key_here_change_in_production
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Service Configuration
AI_SERVICE_PORT=8000
AI_SERVICE_HOST=0.0.0.0
DEBUG=true

# Rate Limiting
RATE_LIMIT_ENABLED=true

# Monitoring
METRICS_ENABLED=true
"""
        env_path.write_text(sample_env)
        print(f"   Created sample .env file at {env_path}")
        print("   Please edit it with your actual API keys and configuration")


if __name__ == "__main__":
    print("🧪 Comforter AI Service - Startup Test")
    print("=" * 50)

    # Test environment
    env_ok = test_environment()

    # Create sample .env if missing
    create_sample_env()

    # Test startup
    startup_ok = asyncio.run(test_startup())

    print("\n" + "=" * 50)
    if startup_ok:
        print("🎉 SUCCESS: AI service is ready!")
        print("\nTo start the server, run:")
        print("   uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload")
    else:
        print("❌ FAILED: Issues found during startup test")
        exit(1)
