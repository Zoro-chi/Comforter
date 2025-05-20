"""
Environment variable loader utility for Comforter AI agents.

This module provides a consistent way to load environment variables for all agents,
prioritizing local development environment variables when running locally.
"""

import os
import logging
from dotenv import load_dotenv


def load_environment_variables(agent_name=None):
    """
    Load environment variables with appropriate priority:
    1. In Docker container: use .env (for containerized deployment)
    2. Local development: use local.env
    3. System environment variables (fallback)

    Args:
        agent_name: Optional agent name for logging purposes

    Returns:
        True if environment variables were loaded successfully
    """
    logger = logging.getLogger(
        f"agent.{agent_name}" if agent_name else "utils.env_loader"
    )

    # Define paths for environment files
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    local_env_path = os.path.join(base_dir, "local.env")
    env_path = os.path.join(base_dir, ".env")

    # Check if we're in a Docker container
    in_docker = os.environ.get("DOCKER_CONTAINER") == "true" or os.path.exists(
        "/.dockerenv"
    )

    # In Docker: prioritize .env file for containerized deployment
    if in_docker and os.path.exists(env_path):
        load_dotenv(dotenv_path=env_path, override=True)
        logger.info(f"Docker environment detected, loaded variables from: {env_path}")
        return True
    # Local development: use local.env
    elif not in_docker and os.path.exists(local_env_path):
        load_dotenv(dotenv_path=local_env_path, override=True)
        logger.info(
            f"Local environment detected, loaded variables from: {local_env_path}"
        )
        return True
    # Fallback to .env if local.env doesn't exist or as secondary choice in Docker
    elif os.path.exists(env_path):
        load_dotenv(dotenv_path=env_path, override=True)
        logger.info(f"Loaded environment variables from: {env_path}")
        return True
    else:
        # Try default locations
        load_dotenv()
        logger.info("Attempted to load .env file from default locations")
        return True
