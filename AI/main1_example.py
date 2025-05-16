"""
Comforter AI API Service

This is a consolidated API service for all Comforter AI agents.
"""

import os
from typing import Dict, List, Optional
from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel
from dotenv import load_dotenv

# Import agents
from scriptureSearchAgent.scripture_agent import ScriptureSearchAgent

# Import other agents as you develop them
# from commentaryAgent.commentary_agent import CommentaryAgent
# from devotionalCreatorAgent.devotional_agent import DevotionalAgent
# from prayerAssistantAgent.prayer_agent import PrayerAgent
# from studyGuideAgent.study_guide_agent import StudyGuideAgent
# from userProfileAgent.user_profile_agent import UserProfileAgent
# from orchestratorAgent.orchestrator import OrchestratorAgent

# Load environment variables from .env file if present
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("comforter.api")

env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
    logger.info(f"Loaded environment variables from: {env_path}")
else:
    load_dotenv()
    logger.info("Attempted to load .env file from default locations")

# Initialize FastAPI app
app = FastAPI(
    title="Comforter AI API",
    description="API for Comforter AI agents providing Bible study and spiritual guidance services",
    version="0.1.0",
)

# Initialize agents
scripture_agent = ScriptureSearchAgent()
# Initialize other agents as you develop them
# commentary_agent = CommentaryAgent()
# devotional_agent = DevotionalAgent()
# prayer_agent = PrayerAgent()
# study_guide_agent = StudyGuideAgent()
# user_profile_agent = UserProfileAgent()
# orchestrator = OrchestratorAgent()


# Models for API requests and responses
class ScriptureSearchRequest(BaseModel):
    query: str
    limit: Optional[int] = 5


class ScriptureVerse(BaseModel):
    reference: str
    text: str
    relevance: float


class ScriptureSearchResponse(BaseModel):
    verses: List[ScriptureVerse]
    query: str


# API routes
@app.get("/")
async def root():
    """Root endpoint that returns API information."""
    return {
        "message": "Welcome to the Comforter AI API",
        "version": "0.1.0",
        "endpoints": [
            "/scripture-search",
            # Add other endpoints as they are developed
        ],
    }


@app.post("/scripture-search", response_model=ScriptureSearchResponse)
async def search_scripture(request: ScriptureSearchRequest):
    """Search for Bible verses related to the query."""
    try:
        results = await scripture_agent.search(request.query, limit=request.limit)
        return {"verses": results, "query": request.query}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Add routes for other agents as you develop them

# Middleware setup, logging, etc. can be added here

if __name__ == "__main__":
    # This block runs when the script is executed directly (for testing)
    import uvicorn

    # Use environment variable with no default value
    port = int(os.environ["API_PORT"])
    uvicorn.run(app, host="0.0.0.0", port=port)
