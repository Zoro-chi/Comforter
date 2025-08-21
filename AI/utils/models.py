"""
Pydantic models for the Comforter AI API.

This module defines all request and response models used by the FastAPI application.
"""

from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Union
from datetime import datetime


# Request Models


class ScriptureSearchRequest(BaseModel):
    """Request model for scripture search"""

    query: str = Field(
        ..., description="Search query for finding relevant Bible verses"
    )
    limit: Optional[int] = Field(
        5, ge=1, le=50, description="Maximum number of verses to return"
    )
    context: Optional[str] = Field(
        None, description="Additional context for the search"
    )
    user_id: str = Field(..., description="ID of the user making the request")

    class Config:
        schema_extra = {
            "example": {
                "query": "God's love and forgiveness",
                "limit": 5,
                "context": "Looking for comfort during difficult times",
                "user_id": "user123",
            }
        }


class ChatRequest(BaseModel):
    """Request model for chat/conversation"""

    message: str = Field(..., description="User's message to the AI assistant")
    user_id: str = Field(..., description="ID of the user")
    conversation_id: Optional[str] = Field(
        None, description="ID of the ongoing conversation"
    )
    context: Optional[Dict[str, Any]] = Field(
        None, description="Additional context for the conversation"
    )
    conversation_history: Optional[List[Dict[str, Any]]] = Field(
        default_factory=list, description="Previous conversation messages"
    )

    class Config:
        schema_extra = {
            "example": {
                "message": "I'm feeling anxious about the future. Can you help me find peace?",
                "user_id": "user123",
                "conversation_id": "conv456",
                "context": {"mood": "anxious", "topic": "anxiety"},
            }
        }


class DevotionalRequest(BaseModel):
    """Request model for devotional generation"""

    topic: Optional[str] = Field(None, description="Specific topic for the devotional")
    verses: Optional[List[str]] = Field(
        None, description="Specific Bible verses to include"
    )
    user_preferences: Optional[Dict[str, Any]] = Field(
        None, description="User's preferences for devotional style"
    )
    user_id: str = Field(..., description="ID of the user")

    class Config:
        schema_extra = {
            "example": {
                "topic": "faith in difficult times",
                "verses": ["Jeremiah 29:11", "Romans 8:28"],
                "user_preferences": {"length": "medium", "style": "contemplative"},
                "user_id": "user123",
            }
        }


class PrayerRequest(BaseModel):
    """Request model for prayer generation"""

    prayer_type: str = Field(
        ..., description="Type of prayer (thanksgiving, petition, intercession, etc.)"
    )
    topic: Optional[str] = Field(
        None, description="Specific topic or intention for the prayer"
    )
    verses: Optional[List[str]] = Field(
        None, description="Bible verses to incorporate into the prayer"
    )
    user_id: str = Field(..., description="ID of the user")

    class Config:
        schema_extra = {
            "example": {
                "prayer_type": "thanksgiving",
                "topic": "family blessings",
                "verses": ["1 Thessalonians 5:18"],
                "user_id": "user123",
            }
        }


class CommentaryRequest(BaseModel):
    """Request model for commentary generation"""

    verse_reference: str = Field(
        ..., description="Bible verse reference (e.g., 'John 3:16')"
    )
    commentary_type: str = Field(
        ..., description="Type of commentary (theological, historical, practical)"
    )
    user_id: str = Field(..., description="ID of the user")
    verse_content: Optional[str] = Field(
        None, description="Raw verse content text when available"
    )

    class Config:
        schema_extra = {
            "example": {
                "verse_reference": "John 3:16",
                "commentary_type": "practical",
                "user_id": "user123",
            }
        }


class StudyGuideRequest(BaseModel):
    """Request model for study guide generation"""

    topic: str = Field(..., description="Topic for the study guide")
    difficulty_level: str = Field(
        ..., description="Difficulty level (beginner, intermediate, advanced)"
    )
    duration: Optional[str] = Field(
        None, description="Study duration (daily, weekly, monthly)"
    )
    user_id: str = Field(..., description="ID of the user")

    class Config:
        schema_extra = {
            "example": {
                "topic": "The Fruits of the Spirit",
                "difficulty_level": "intermediate",
                "duration": "weekly",
                "user_id": "user123",
            }
        }


class OrchestrationRequest(BaseModel):
    """Request model for multi-agent orchestration"""

    query: str = Field(..., description="Complex query requiring multiple agents")
    user_id: str = Field(..., description="ID of the user")
    requested_agents: Optional[List[str]] = Field(
        None, description="Specific agents to use"
    )
    context: Optional[Dict[str, Any]] = Field(
        None, description="Additional context for processing"
    )

    class Config:
        schema_extra = {
            "example": {
                "query": "Help me understand forgiveness and find relevant scriptures and prayers",
                "user_id": "user123",
                "requested_agents": [
                    "scripture_search",
                    "commentary",
                    "prayer_assistant",
                ],
                "context": {"recent_conflict": True, "seeking_healing": True},
            }
        }


# Response Models


class ScriptureVerse(BaseModel):
    """Model for a single Bible verse in search results"""

    reference: str = Field(..., description="Bible verse reference")
    text: str = Field(..., description="Text of the verse")
    relevance: float = Field(
        ..., ge=0.0, le=1.0, description="Relevance score for the search query"
    )


class ScriptureSearchResponse(BaseModel):
    """Response model for scripture search"""

    verses: List[ScriptureVerse] = Field(
        ..., description="List of relevant Bible verses"
    )
    query: str = Field(..., description="Original search query")
    total_results: int = Field(..., description="Total number of results found")

    class Config:
        schema_extra = {
            "example": {
                "verses": [
                    {
                        "reference": "John 3:16",
                        "text": "For God so loved the world that he gave his one and only Son...",
                        "relevance": 0.95,
                    }
                ],
                "query": "God's love",
                "total_results": 1,
            }
        }


class ChatResponse(BaseModel):
    """Response model for chat/conversation"""

    message: str = Field(..., description="AI assistant's response")
    conversation_id: Optional[str] = Field(None, description="ID of the conversation")
    timestamp: float = Field(..., description="Timestamp of the response")
    suggested_actions: List[str] = Field([], description="Suggested follow-up actions")

    class Config:
        schema_extra = {
            "example": {
                "message": "I understand you're feeling anxious. Let me share some scripture that might bring you peace...",
                "conversation_id": "conv456",
                "timestamp": 1234567890.0,
                "suggested_actions": [
                    "Search for peace scriptures",
                    "Generate a calming prayer",
                ],
            }
        }


class DevotionalResponse(BaseModel):
    """Response model for devotional generation"""

    title: str = Field(..., description="Title of the devotional")
    content: str = Field(..., description="Main content of the devotional")
    scripture_references: List[str] = Field(
        ..., description="Bible verses referenced in the devotional"
    )
    prayer: str = Field(..., description="Closing prayer")
    reflection_questions: List[str] = Field(..., description="Questions for reflection")
    created_at: float = Field(
        ..., description="Timestamp when the devotional was created"
    )

    class Config:
        schema_extra = {
            "example": {
                "title": "Finding Peace in God's Promises",
                "content": "In times of uncertainty, we can find comfort in knowing that God...",
                "scripture_references": ["Jeremiah 29:11", "Philippians 4:6-7"],
                "prayer": "Dear Lord, help us to trust in Your perfect plan...",
                "reflection_questions": [
                    "How have you experienced God's peace in difficult times?"
                ],
                "created_at": 1234567890.0,
            }
        }


class PrayerResponse(BaseModel):
    """Response model for prayer generation"""

    prayer_text: str = Field(..., description="Generated prayer text")
    prayer_type: str = Field(..., description="Type of prayer")
    scripture_references: List[str] = Field(
        ..., description="Bible verses that inspired the prayer"
    )
    themes: List[str] = Field(..., description="Main themes of the prayer")
    created_at: float = Field(..., description="Timestamp when the prayer was created")

    class Config:
        schema_extra = {
            "example": {
                "prayer_text": "Heavenly Father, we come before You with grateful hearts...",
                "prayer_type": "thanksgiving",
                "scripture_references": ["1 Thessalonians 5:18", "Psalm 100:4"],
                "themes": ["gratitude", "family", "blessings"],
                "created_at": 1234567890.0,
            }
        }


class CommentaryResponse(BaseModel):
    """Response model for commentary generation"""

    verse_reference: str = Field(..., description="Bible verse reference")
    commentary_text: str = Field(..., description="Generated commentary")
    commentary_type: str = Field(..., description="Type of commentary")
    key_themes: List[str] = Field(..., description="Key themes identified in the verse")
    cross_references: List[str] = Field(..., description="Related Bible verses")
    historical_context: str = Field(..., description="Historical context of the verse")
    practical_application: str = Field(..., description="How to apply this verse today")
    created_at: float = Field(
        ..., description="Timestamp when the commentary was created"
    )

    class Config:
        schema_extra = {
            "example": {
                "verse_reference": "John 3:16",
                "commentary_text": "This verse encapsulates the heart of the Gospel message...",
                "commentary_type": "theological",
                "key_themes": ["God's love", "salvation", "eternal life"],
                "cross_references": ["Romans 5:8", "1 John 4:9"],
                "historical_context": "Jesus spoke these words to Nicodemus...",
                "practical_application": "We can trust in God's love for us today...",
                "created_at": 1234567890.0,
            }
        }


class StudyGuideLesson(BaseModel):
    """Model for a single lesson in a study guide"""

    lesson_number: int = Field(..., description="Lesson number")
    title: str = Field(..., description="Lesson title")
    scripture_reading: str = Field(..., description="Scripture passage for this lesson")
    key_points: List[str] = Field(..., description="Key points to study")
    discussion_questions: List[str] = Field(
        ..., description="Questions for discussion or reflection"
    )
    prayer_focus: str = Field(..., description="Prayer focus for this lesson")


class StudyGuideResponse(BaseModel):
    """Response model for study guide generation"""

    title: str = Field(..., description="Title of the study guide")
    topic: str = Field(..., description="Main topic")
    difficulty_level: str = Field(..., description="Difficulty level")
    overview: str = Field(..., description="Overview of the study guide")
    lessons: List[StudyGuideLesson] = Field(..., description="Individual lessons")
    scripture_readings: List[str] = Field(
        ..., description="All scripture readings for the guide"
    )
    discussion_questions: List[str] = Field(
        ..., description="General discussion questions"
    )
    additional_resources: List[str] = Field(
        ..., description="Additional resources for study"
    )
    created_at: float = Field(
        ..., description="Timestamp when the study guide was created"
    )

    class Config:
        schema_extra = {
            "example": {
                "title": "Understanding the Fruits of the Spirit",
                "topic": "The Fruits of the Spirit",
                "difficulty_level": "intermediate",
                "overview": "This study explores the nine fruits of the Spirit...",
                "lessons": [
                    {
                        "lesson_number": 1,
                        "title": "Love - The Greatest Fruit",
                        "scripture_reading": "1 Corinthians 13:1-13",
                        "key_points": ["Definition of biblical love", "Love in action"],
                        "discussion_questions": ["How do you show love to others?"],
                        "prayer_focus": "Asking God to increase love in our hearts",
                    }
                ],
                "scripture_readings": ["Galatians 5:22-23", "1 Corinthians 13:1-13"],
                "discussion_questions": [
                    "How do the fruits of the Spirit work together?"
                ],
                "additional_resources": ["'Mere Christianity' by C.S. Lewis"],
                "created_at": 1234567890.0,
            }
        }


class OrchestrationResponse(BaseModel):
    """Response model for multi-agent orchestration"""

    query: str = Field(..., description="Original query")
    agents_used: List[str] = Field(
        ..., description="List of agents that processed the request"
    )
    results: Dict[str, Any] = Field(..., description="Results from each agent")
    summary: str = Field(..., description="Summary of the orchestrated response")
    processing_time: float = Field(..., description="Total processing time in seconds")
    created_at: float = Field(
        ..., description="Timestamp when the request was processed"
    )

    class Config:
        schema_extra = {
            "example": {
                "query": "Help me understand forgiveness",
                "agents_used": ["scripture_search", "commentary", "prayer_assistant"],
                "results": {
                    "scripture_search": {
                        "verses": [{"reference": "Matthew 6:14-15", "text": "..."}]
                    },
                    "commentary": {
                        "commentary_text": "Forgiveness is central to the Christian faith..."
                    },
                    "prayer_assistant": {
                        "prayer_text": "Lord, help us to forgive as You have forgiven us..."
                    },
                },
                "summary": "Here's what I found about forgiveness, including relevant scriptures, commentary, and a prayer...",
                "processing_time": 2.5,
                "created_at": 1234567890.0,
            }
        }


# Error Models


class ErrorResponse(BaseModel):
    """Standard error response model"""

    error: str = Field(..., description="Error type")
    message: str = Field(..., description="Error message")
    details: Optional[Dict[str, Any]] = Field(
        None, description="Additional error details"
    )
    timestamp: float = Field(..., description="Timestamp when the error occurred")

    class Config:
        schema_extra = {
            "example": {
                "error": "ValidationError",
                "message": "Invalid request parameters",
                "details": {"field": "query", "issue": "Field is required"},
                "timestamp": 1234567890.0,
            }
        }
