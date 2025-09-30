"""
Schemas for Personalized Devotional Creator Agent
"""

from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum
from datetime import datetime


class ReadingFrequency(str, Enum):
    """User's reading frequency"""

    DAILY = "daily"
    WEEKLY = "weekly"
    OCCASIONAL = "occasional"
    IRREGULAR = "irregular"


class DevotionalLength(str, Enum):
    """Devotional length preferences"""

    SHORT = "short"  # 2-3 minutes
    MEDIUM = "medium"  # 5-7 minutes
    LONG = "long"  # 10-15 minutes
    EXTENDED = "extended"  # 15+ minutes


class SermonLength(str, Enum):
    """Sermon length preferences"""

    OUTLINE = "outline"  # Key points only
    SHORT = "short"  # 10-15 minutes
    STANDARD = "standard"  # 20-30 minutes
    EXTENDED = "extended"  # 45+ minutes


class ReadingHabit(BaseModel):
    """User's reading habits and history"""

    frequency: ReadingFrequency = ReadingFrequency.DAILY
    preferred_time: Optional[str] = "morning"  # morning, evening, anytime
    last_read_passages: Optional[List[str]] = Field(default_factory=list)
    favorite_books: Optional[List[str]] = Field(default_factory=list)
    current_study_topics: Optional[List[str]] = Field(default_factory=list)
    reading_streak_days: Optional[int] = 0
    total_devotions_read: Optional[int] = 0


class ChatInsight(BaseModel):
    """Insights from user's chat interactions"""

    recent_questions: Optional[List[str]] = Field(default_factory=list)
    spiritual_concerns: Optional[List[str]] = Field(default_factory=list)
    prayer_requests: Optional[List[str]] = Field(default_factory=list)
    topics_of_interest: Optional[List[str]] = Field(default_factory=list)
    emotional_state_indicators: Optional[List[str]] = Field(default_factory=list)


class PersonalizedDevotionalRequest(BaseModel):
    """Request for personalized devotional generation"""

    # Core request info
    user_id: str = Field(..., description="User identifier")
    request_date: Optional[datetime] = Field(default_factory=datetime.utcnow)

    # Personalization data
    user_preferences: Optional[Dict[str, Any]] = Field(default_factory=dict)
    reading_habit: Optional[ReadingHabit] = Field(default_factory=ReadingHabit)
    chat_insights: Optional[ChatInsight] = Field(default_factory=ChatInsight)

    # Devotional preferences
    length: DevotionalLength = DevotionalLength.MEDIUM
    focus_theme: Optional[str] = None  # Optional specific theme
    include_sermon: bool = False
    sermon_length: SermonLength = SermonLength.OUTLINE

    # Scripture preferences
    preferred_books: Optional[List[str]] = Field(default_factory=list)
    avoid_recent_passages: bool = True
    scripture_depth: str = "balanced"  # light, balanced, deep

    # Special considerations
    special_occasions: Optional[List[str]] = Field(
        default_factory=list
    )  # holidays, life events
    current_life_season: Optional[str] = None  # student, parent, elderly, etc.


class SermonRequest(BaseModel):
    """Request for sermon generation"""

    user_id: str = Field(..., description="User identifier")
    devotional_theme: str = Field(..., description="Main devotional theme")
    scripture_references: List[str] = Field(
        ..., description="Scripture passages to focus on"
    )
    length: SermonLength = SermonLength.STANDARD
    sermon_style: Optional[str] = "expository"  # expository, topical, narrative
    audience: Optional[str] = "general"  # general, youth, adults, seniors
    user_preferences: Optional[Dict[str, Any]] = Field(default_factory=dict)


class PersonalizedDevotionalResponse(BaseModel):
    """Response from personalized devotional generation"""

    # Core devotional content
    title: str
    anchor_verse: Optional[str] = None  # Main scripture verse with reference
    daily_theme: Optional[str] = None  # Central theme/message for the day
    scripture_references: List[str] = Field(default_factory=list)
    opening_prayer: Optional[str] = None
    devotional_text: str
    reflection_questions: Optional[List[str]] = Field(default_factory=list)
    action_step: Optional[str] = None  # Practical takeaway for the day
    prayer_points: Optional[List[str]] = Field(default_factory=list)
    closing_prayer: Optional[str] = None
    next_suggested_reading: Optional[List[str]] = Field(default_factory=list)

    # Personalization metadata
    personalization_factors: Optional[List[str]] = Field(default_factory=list)
    spiritual_focus_areas: Optional[List[str]] = Field(default_factory=list)

    # Optional sermon content
    sermon_outline: Optional[str] = None
    sermon_full_text: Optional[str] = None

    # Generation metadata
    generated_at: datetime = Field(default_factory=datetime.utcnow)
    estimated_reading_time: Optional[int] = None  # minutes
    difficulty_level: Optional[str] = "intermediate"


    # YouTube video integration
    video_url: Optional[str] = None  # YouTube video URL
    video_embed_url: Optional[str] = None  # YouTube embed URL
    video_title: Optional[str] = None  # Video title
    video_thumbnail: Optional[str] = None  # Video thumbnail URL
    video_channel: Optional[str] = None  # Channel name
    has_video: bool = False  # Whether video was found
    # AI metadata
    generation_source: str = "personalized_devotional_agent"
    model_version: Optional[str] = None


class SermonResponse(BaseModel):
    """Response from sermon generation"""

    # Core sermon content
    title: str
    main_scripture: str
    sermon_outline: str
    full_text: Optional[str] = None
    key_points: List[str] = Field(default_factory=list)

    # Sermon structure
    introduction: Optional[str] = None
    main_body: Optional[str] = None
    conclusion: Optional[str] = None
    call_to_action: Optional[str] = None

    # Metadata
    estimated_delivery_time: Optional[int] = None  # minutes
    difficulty_level: str = "intermediate"
    target_audience: str = "general"
    generated_at: datetime = Field(default_factory=datetime.utcnow)


class DevotionalHistory(BaseModel):
    """User's devotional history for tracking"""

    user_id: str
    devotion_id: str
    date_generated: datetime
    date_read: Optional[datetime] = None
    was_completed: bool = False
    user_rating: Optional[int] = None  # 1-5 stars
    user_feedback: Optional[str] = None
    themes_covered: List[str] = Field(default_factory=list)
    scripture_references: List[str] = Field(default_factory=list)
