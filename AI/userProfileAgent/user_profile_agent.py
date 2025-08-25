"""
UserProfileAgent - Manages user preferences and reading history.

This agent is responsible for:
1. Storing and retrieving user preferences
2. Tracking reading history and engagement data
3. Providing personalization data to other agents
4. Analyzing usage patterns for better recommendations

Uses Redis for efficient storage and retrieval of user profile data.
"""

import logging
import os
import sys
from typing import Dict, List, Any, Optional, Union, Set
from pydantic import Field, BaseModel, validator
from enum import Enum
import json
from datetime import datetime, timedelta
import uuid
import random

# Add the parent directory to sys.path to import the baseAgent module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import base agent classes
from baseAgent.base_agent import BaseAgent, AgentRequest, AgentResponse

# Import Redis utilities
from utils.redis import CacheManager, RateLimiter

# Configure logging
logger = logging.getLogger("agent.user_profile")


class ProfileOperationType(str, Enum):
    """Types of operations that can be performed on a user profile."""

    GET_PROFILE = "get_profile"
    UPDATE_PREFERENCES = "update_preferences"
    RECORD_READING = "record_reading"
    GET_READING_HISTORY = "get_reading_history"
    GET_RECOMMENDATIONS = "get_recommendations"
    GET_STATS = "get_stats"


class TopicInterest(str, Enum):
    """Common biblical topics users might be interested in."""

    LOVE = "love"
    FAITH = "faith"
    HOPE = "hope"
    FORGIVENESS = "forgiveness"
    PRAYER = "prayer"
    SALVATION = "salvation"
    WISDOM = "wisdom"
    PEACE = "peace"
    JOY = "joy"
    FAMILY = "family"
    LEADERSHIP = "leadership"
    HEALING = "healing"
    GRACE = "grace"
    RELATIONSHIPS = "relationships"
    SPIRITUAL_GROWTH = "spiritual_growth"
    OTHER = "other"


class ReadingLevel(str, Enum):
    """Reading levels for content personalization."""

    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class UserPreferences(BaseModel):
    """Model for user's preferences."""

    preferred_translation: Optional[str] = "KJV"
    favorite_books: Optional[List[str]] = Field(default_factory=list)
    topics_of_interest: Optional[List[TopicInterest]] = Field(default_factory=list)
    reading_level: Optional[ReadingLevel] = ReadingLevel.INTERMEDIATE
    content_length_preference: Optional[str] = "medium"  # short, medium, or long
    devotional_frequency: Optional[str] = "daily"  # daily, weekly
    notification_preferences: Optional[Dict[str, bool]] = Field(default_factory=dict)
    accessibility_settings: Optional[Dict[str, Any]] = Field(default_factory=dict)
    theological_leaning: Optional[str] = None  # e.g., "reformed", "charismatic"

    @validator("favorite_books", "topics_of_interest", pre=True)
    def ensure_lists(cls, v):
        """Ensure favorite_books and topics_of_interest are lists."""
        if v is None:
            return []
        return v

    @validator("notification_preferences", "accessibility_settings", pre=True)
    def ensure_dicts(cls, v):
        """Ensure notification_preferences and accessibility_settings are dicts."""
        if v is None:
            return {}
        return v


class ReadingEntry(BaseModel):
    """Model for a single reading history entry."""

    timestamp: str  # ISO format timestamp
    reference: str  # Bible reference (book, chapter, verse)
    duration_seconds: Optional[int] = None  # How long the user spent reading
    completed: bool = True  # Whether the user finished reading this section
    engagement_level: Optional[int] = None  # 1-5 rating of engagement if provided


class ReadingHistory(BaseModel):
    """Model for user's reading history."""

    entries: List[ReadingEntry] = Field(default_factory=list)
    recent_searches: Optional[List[str]] = Field(default_factory=list)
    bookmarks: Optional[List[str]] = Field(default_factory=list)
    highlights: Optional[Dict[str, str]] = Field(
        default_factory=dict
    )  # reference -> highlight text
    most_read_books: Optional[Dict[str, int]] = Field(
        default_factory=dict
    )  # book -> count

    @validator("entries", "recent_searches", "bookmarks", pre=True)
    def ensure_lists(cls, v):
        """Ensure entries, recent_searches, and bookmarks are lists."""
        if v is None:
            return []
        return v

    @validator("highlights", "most_read_books", pre=True)
    def ensure_dicts(cls, v):
        """Ensure highlights and most_read_books are dicts."""
        if v is None:
            return {}
        return v


class UserProfileRequest(AgentRequest):
    """Request model for UserProfileAgent."""

    operation: ProfileOperationType
    user_id: str  # Required for all profile operations
    preferences: Optional[UserPreferences] = None
    reading_entry: Optional[ReadingEntry] = None
    time_range: Optional[str] = "all"  # "day", "week", "month", "year", "all"
    limit: Optional[int] = 100  # For history/recommendation limits
    include_recommendations: Optional[bool] = False


class UserProfileResponse(AgentResponse):
    """Response model for UserProfileAgent."""

    user_id: Optional[str] = None
    preferences: Optional[UserPreferences] = None
    reading_history: Optional[ReadingHistory] = None
    recommendations: Optional[Dict[str, List[str]]] = Field(default_factory=dict)
    stats: Optional[Dict[str, Any]] = Field(default_factory=dict)
    message: Optional[str] = None


class UserProfileAgent(BaseAgent):
    """
    Agent for managing user profiles, preferences, and reading history.

    Provides methods to store, retrieve, and analyze user profile data
    for personalization across the application.
    """

    def __init__(self, config: Dict[str, Any] = None):
        """Initialize the UserProfileAgent."""
        super().__init__(name="user_profile_agent", config=config)

        # Initialize Redis cache managers
        self.profile_cache = CacheManager(
            namespace="user_profiles", default_ttl=86400 * 30
        )  # 30 days
        self.history_cache = CacheManager(
            namespace="reading_history", default_ttl=86400 * 90
        )  # 90 days

        # Rate limiter for recommendation generation (more computationally expensive)
        self.rec_rate_limiter = RateLimiter(
            namespace="profile_recommendations", max_calls=10, period=60
        )

        logger.info("UserProfileAgent initialized")

    async def process(self, request: AgentRequest) -> AgentResponse:
        """
        Process a user profile request.

        This method conforms to the BaseAgent interface and delegates to
        the execute method with appropriate type conversion.

        Args:
            request: AgentRequest object to process

        Returns:
            AgentResponse with the result
        """
        # Validate input is UserProfileRequest
        if not isinstance(request, UserProfileRequest):
            return UserProfileResponse(
                success=False,
                error="Invalid request type. Expected UserProfileRequest.",
            )

        # Delegate to execute method
        return await self.execute(request)

    async def execute(self, request: UserProfileRequest) -> UserProfileResponse:
        """
        Execute a user profile operation based on the request.

        Args:
            request: UserProfileRequest containing the operation and necessary data

        Returns:
            UserProfileResponse with the result of the operation
        """
        # Default response
        response = UserProfileResponse(user_id=request.user_id)

        # Validate user_id is present
        if not request.user_id:
            response.success = False
            response.error = "User ID is required for all profile operations"
            return response

        try:
            # Route to the appropriate method based on operation
            if request.operation == ProfileOperationType.GET_PROFILE:
                return await self._get_profile(request)

            elif request.operation == ProfileOperationType.UPDATE_PREFERENCES:
                return await self._update_preferences(request)

            elif request.operation == ProfileOperationType.RECORD_READING:
                return await self._record_reading(request)

            elif request.operation == ProfileOperationType.GET_READING_HISTORY:
                return await self._get_reading_history(request)

            elif request.operation == ProfileOperationType.GET_RECOMMENDATIONS:
                # Check rate limiting for recommendation generation
                if not self.rec_rate_limiter.check_rate_limit(request.user_id):
                    response.success = False
                    response.error = "Rate limit exceeded for recommendation requests"
                    return response

                return await self._get_recommendations(request)

            elif request.operation == ProfileOperationType.GET_STATS:
                return await self._get_stats(request)

            else:
                response.success = False
                response.error = f"Unknown operation: {request.operation}"
                return response

        except Exception as e:
            logger.error(f"Error in UserProfileAgent.execute: {e}", exc_info=True)
            response.success = False
            response.error = f"An error occurred: {str(e)}"
            return response

    async def process_request(self, request: AgentRequest) -> AgentResponse:
        """
        Process a request using the agent's execute method.

        This method provides compatibility with the orchestrator service
        which expects a process_request method.

        Args:
            request: The request to process

        Returns:
            The processed response
        """
        # Convert AgentRequest to UserProfileRequest
        metadata = request.metadata or {}

        # Determine operation type from query or metadata
        operation = ProfileOperationType.GET_PROFILE  # Default
        if "update_preferences" in request.query.lower():
            operation = ProfileOperationType.UPDATE_PREFERENCES
        elif "record_reading" in request.query.lower():
            operation = ProfileOperationType.RECORD_READING
        elif "reading_history" in request.query.lower():
            operation = ProfileOperationType.GET_READING_HISTORY
        elif "recommendations" in request.query.lower():
            operation = ProfileOperationType.GET_RECOMMENDATIONS
        elif "stats" in request.query.lower():
            operation = ProfileOperationType.GET_STATS

        profile_request = UserProfileRequest(
            request_id=request.request_id,
            user_id=request.user_id,
            operation=operation,
            data=metadata.get("data", {}),
            metadata=request.metadata,
        )

        # Execute the user profile operation
        profile_response = await self.execute(profile_request)

        # Convert UserProfileResponse to AgentResponse
        return AgentResponse(
            success=profile_response.success,
            content=profile_response.data if profile_response.success else None,
            error=profile_response.error,
            metadata=profile_response.metadata,
        )

    async def _get_profile(self, request: UserProfileRequest) -> UserProfileResponse:
        """
        Get a user's complete profile including preferences and summary of reading history.

        Args:
            request: UserProfileRequest with user_id

        Returns:
            UserProfileResponse with preferences and summary stats
        """
        response = UserProfileResponse(user_id=request.user_id)

        # Get user preferences from Redis
        preferences_key = f"user:{request.user_id}:preferences"
        preferences_data = self.profile_cache.get(preferences_key)

        if preferences_data:
            logger.info(f"Found preferences for user {request.user_id}")
            # Convert Redis data to UserPreferences model
            response.preferences = UserPreferences(**preferences_data)
        else:
            # Create default preferences if none exist
            logger.info(
                f"No preferences found for user {request.user_id}, creating defaults"
            )
            response.preferences = UserPreferences()
            # Save default preferences
            self.profile_cache.set(preferences_key, response.preferences.model_dump())

        # Also include a summary of reading history
        response.reading_history = await self._get_reading_history_internal(
            request.user_id, limit=10
        )

        # Include some basic stats
        response.stats = await self._calculate_basic_stats(request.user_id)

        # Success!
        response.message = "Profile retrieved successfully"
        return response

    async def _update_preferences(
        self, request: UserProfileRequest
    ) -> UserProfileResponse:
        """
        Update user preferences.

        Args:
            request: UserProfileRequest with preferences data

        Returns:
            UserProfileResponse with updated preferences
        """
        response = UserProfileResponse(user_id=request.user_id)

        if not request.preferences:
            response.success = False
            response.error = "No preferences provided for update"
            return response

        # Get existing preferences
        preferences_key = f"user:{request.user_id}:preferences"
        existing_prefs = self.profile_cache.get(preferences_key)

        if existing_prefs:
            # Update existing preferences with new values
            logger.info(f"Updating preferences for user {request.user_id}")
            updated_prefs = UserPreferences(**existing_prefs)

            # Update with new values, only non-None values
            update_data = {
                k: v
                for k, v in request.preferences.model_dump().items()
                if v is not None
            }
            for key, value in update_data.items():
                setattr(updated_prefs, key, value)

            response.preferences = updated_prefs
        else:
            # Create new preferences
            logger.info(f"Creating new preferences for user {request.user_id}")
            response.preferences = request.preferences

        # Save to Redis
        self.profile_cache.set(preferences_key, response.preferences.model_dump())

        # Success!
        response.message = "Preferences updated successfully"
        return response

    async def _record_reading(self, request: UserProfileRequest) -> UserProfileResponse:
        """
        Record a reading activity in the user's history.

        Args:
            request: UserProfileRequest with reading_entry data

        Returns:
            UserProfileResponse with confirmation message
        """
        response = UserProfileResponse(user_id=request.user_id)

        if not request.reading_entry:
            response.success = False
            response.error = "No reading entry provided"
            return response

        # Format the reading history key
        history_key = f"user:{request.user_id}:reading_history"

        # Get existing history
        history_data = self.history_cache.get(history_key) or {"entries": []}

        # Add new entry to history
        history_data["entries"].insert(
            0, request.reading_entry.model_dump()
        )  # Add to beginning of list

        # Limit history size to prevent excessive memory usage
        if len(history_data["entries"]) > 1000:
            history_data["entries"] = history_data["entries"][:1000]

        # Save back to Redis
        self.history_cache.set(history_key, history_data)

        # Update most-read books statistics
        await self._update_reading_stats(request.user_id, request.reading_entry)

        # Success!
        response.message = "Reading activity recorded successfully"
        return response

    async def _get_reading_history(
        self, request: UserProfileRequest
    ) -> UserProfileResponse:
        """
        Get a user's reading history.

        Args:
            request: UserProfileRequest with time_range and limit

        Returns:
            UserProfileResponse with reading history
        """
        response = UserProfileResponse(user_id=request.user_id)

        # Get reading history based on time range and limit
        response.reading_history = await self._get_reading_history_internal(
            request.user_id, time_range=request.time_range, limit=request.limit
        )

        # Success!
        response.message = (
            f"Retrieved {len(response.reading_history.entries)} reading history entries"
        )
        return response

    async def _get_recommendations(
        self, request: UserProfileRequest
    ) -> UserProfileResponse:
        """
        Generate personalized recommendations based on user profile.

        Args:
            request: UserProfileRequest with user_id and optional parameters

        Returns:
            UserProfileResponse with recommendations
        """
        response = UserProfileResponse(user_id=request.user_id)

        # Get user profile data needed for recommendations
        preferences = await self._get_preferences_internal(request.user_id)
        reading_history = await self._get_reading_history_internal(
            request.user_id, limit=100
        )

        # Generate different types of recommendations
        recommendations = {}

        # 1. Books to read next based on favorites and reading history
        recommendations["recommended_books"] = await self._recommend_books(
            preferences.favorite_books, reading_history
        )

        # 2. Topics to explore based on interests
        recommendations["recommended_topics"] = await self._recommend_topics(
            preferences.topics_of_interest
        )

        # 3. Daily verses based on interests
        recommendations["daily_verses"] = await self._recommend_daily_verses(
            preferences.topics_of_interest
        )

        # Add recommendations to response
        response.recommendations = recommendations

        # Success!
        response.message = "Generated personalized recommendations"
        return response

    async def _get_stats(self, request: UserProfileRequest) -> UserProfileResponse:
        """
        Get statistics about the user's reading habits.

        Args:
            request: UserProfileRequest with user_id

        Returns:
            UserProfileResponse with stats
        """
        response = UserProfileResponse(user_id=request.user_id)

        # Calculate comprehensive stats
        response.stats = await self._calculate_comprehensive_stats(request.user_id)

        # Success!
        response.message = "User statistics retrieved successfully"
        return response

    async def _get_preferences_internal(self, user_id: str) -> UserPreferences:
        """
        Internal method to retrieve user preferences.

        Args:
            user_id: User identifier

        Returns:
            UserPreferences object
        """
        preferences_key = f"user:{user_id}:preferences"
        preferences_data = self.profile_cache.get(preferences_key)

        if preferences_data:
            return UserPreferences(**preferences_data)
        else:
            # Return default preferences
            return UserPreferences()

    async def _get_reading_history_internal(
        self, user_id: str, time_range: str = "all", limit: int = 100
    ) -> ReadingHistory:
        """
        Internal method to retrieve reading history.

        Args:
            user_id: User identifier
            time_range: Time range to filter ("day", "week", "month", "year", "all")
            limit: Maximum number of entries to return

        Returns:
            ReadingHistory object
        """
        # Get reading history from Redis
        history_key = f"user:{user_id}:reading_history"
        logger.info(f"Fetching reading history with key: {history_key}")
        history_data = self.history_cache.get(history_key)

        if not history_data:
            logger.warning(f"No reading history found for user {user_id}")
            return ReadingHistory()

        logger.info(
            f"Found reading history data with {len(history_data.get('entries', []))} entries"
        )

        # Convert Redis data to ReadingHistory model
        reading_history = ReadingHistory(**history_data)

        # Filter by time range
        if time_range != "all":
            now = datetime.now()
            filtered_entries = []

            for entry in reading_history.entries:
                entry_time = datetime.fromisoformat(entry.timestamp)

                if time_range == "day" and (now - entry_time) <= timedelta(days=1):
                    filtered_entries.append(entry)
                elif time_range == "week" and (now - entry_time) <= timedelta(days=7):
                    filtered_entries.append(entry)
                elif time_range == "month" and (now - entry_time) <= timedelta(days=30):
                    filtered_entries.append(entry)
                elif time_range == "year" and (now - entry_time) <= timedelta(days=365):
                    filtered_entries.append(entry)

            reading_history.entries = filtered_entries

        # Apply limit
        reading_history.entries = reading_history.entries[:limit]

        return reading_history

    async def _update_reading_stats(
        self, user_id: str, reading_entry: ReadingEntry
    ) -> None:
        """
        Update reading statistics based on a new reading entry.

        Args:
            user_id: User identifier
            reading_entry: The new reading entry
        """
        stats_key = f"user:{user_id}:reading_stats"
        stats_data = self.profile_cache.get(stats_key) or {"most_read_books": {}}

        # Extract book from reference (e.g., "John 3:16" -> "John")
        book = reading_entry.reference.split()[0]

        # Update book count
        if book in stats_data["most_read_books"]:
            stats_data["most_read_books"][book] += 1
        else:
            stats_data["most_read_books"][book] = 1

        # Save back to Redis
        self.profile_cache.set(stats_key, stats_data)

    async def _calculate_basic_stats(self, user_id: str) -> Dict[str, Any]:
        """
        Calculate basic user statistics.

        Args:
            user_id: User identifier

        Returns:
            Dictionary of basic stats
        """
        stats = {
            "total_readings": 0,
            "books_read": set(),
            "chapters_read": set(),
            "reading_streak": 0,
        }

        # Get reading history
        reading_history = await self._get_reading_history_internal(user_id, limit=1000)

        # Get most read books
        stats_key = f"user:{user_id}:reading_stats"
        stats_data = self.profile_cache.get(stats_key) or {"most_read_books": {}}

        stats["total_readings"] = len(reading_history.entries)
        stats["most_read_books"] = dict(
            sorted(
                stats_data["most_read_books"].items(),
                key=lambda item: item[1],
                reverse=True,
            )[:5]
        )  # Top 5 most read books

        # Calculate books and chapters read
        for entry in reading_history.entries:
            parts = entry.reference.split()
            if len(parts) >= 1:
                book = parts[0]
                stats["books_read"].add(book)

                if len(parts) >= 2 and ":" in parts[1]:
                    chapter = f"{book} {parts[1].split(':')[0]}"
                    stats["chapters_read"].add(chapter)

        # Calculate reading streak
        stats["reading_streak"] = await self._calculate_streak(reading_history)

        # Convert sets to counts for serialization
        stats["books_read"] = len(stats["books_read"])
        stats["chapters_read"] = len(stats["chapters_read"])

        return stats

    async def _calculate_comprehensive_stats(self, user_id: str) -> Dict[str, Any]:
        """
        Calculate comprehensive user statistics.

        Args:
            user_id: User identifier

        Returns:
            Dictionary of comprehensive stats
        """
        # Start with basic stats
        stats = await self._calculate_basic_stats(user_id)

        # Get reading history for more detailed analysis
        reading_history = await self._get_reading_history_internal(user_id, limit=1000)

        # Calculate daily and weekly reading patterns
        days_of_week = {
            0: 0,
            1: 0,
            2: 0,
            3: 0,
            4: 0,
            5: 0,
            6: 0,
        }  # Monday = 0, Sunday = 6
        hours_of_day = {h: 0 for h in range(24)}

        total_duration = 0
        reading_sessions = 0

        for entry in reading_history.entries:
            dt = datetime.fromisoformat(entry.timestamp)
            days_of_week[dt.weekday()] += 1
            hours_of_day[dt.hour] += 1

            if entry.duration_seconds:
                total_duration += entry.duration_seconds
                reading_sessions += 1

        # Add to stats
        stats["reading_patterns"] = {
            "days_of_week": days_of_week,
            "hours_of_day": hours_of_day,
        }

        # Calculate average reading time
        stats["avg_reading_time"] = (
            total_duration // reading_sessions if reading_sessions > 0 else 0
        )

        # Get favorite themes/topics based on readings
        # This would ideally connect with another agent like ScriptureSearchAgent
        # to get thematic analysis of the verses read

        return stats

    async def _calculate_streak(self, reading_history: ReadingHistory) -> int:
        """
        Calculate the current reading streak in days.

        Args:
            reading_history: User's reading history

        Returns:
            Number of consecutive days with reading activity
        """
        if not reading_history.entries:
            return 0

        # Get all reading dates
        dates = []
        for entry in reading_history.entries:
            dt = datetime.fromisoformat(entry.timestamp).date()
            dates.append(dt)

        # Sort and deduplicate dates
        unique_dates = sorted(set(dates), reverse=True)

        if not unique_dates:
            return 0

        # Calculate streak
        streak = 1
        today = datetime.now().date()

        # If the most recent reading is not today or yesterday, streak is broken
        if (today - unique_dates[0]).days > 1:
            return 0

        # Count consecutive days
        for i in range(len(unique_dates) - 1):
            if (unique_dates[i] - unique_dates[i + 1]).days == 1:
                streak += 1
            else:
                break

        return streak

    async def _recommend_books(
        self, favorite_books: List[str], reading_history: ReadingHistory
    ) -> List[str]:
        """
        Generate book recommendations based on favorites and reading history.

        Args:
            favorite_books: List of user's favorite books
            reading_history: User's reading history

        Returns:
            List of recommended books
        """
        # Create a sample list of Old and New Testament books
        old_testament = [
            "Genesis",
            "Exodus",
            "Leviticus",
            "Numbers",
            "Deuteronomy",
            "Joshua",
            "Judges",
            "Ruth",
            "1 Samuel",
            "2 Samuel",
            "1 Kings",
            "2 Kings",
            "1 Chronicles",
            "2 Chronicles",
            "Ezra",
            "Nehemiah",
            "Esther",
            "Job",
            "Psalms",
            "Proverbs",
            "Ecclesiastes",
            "Song of Solomon",
            "Isaiah",
            "Jeremiah",
            "Lamentations",
            "Ezekiel",
            "Daniel",
            "Hosea",
            "Joel",
            "Amos",
            "Obadiah",
            "Jonah",
            "Micah",
            "Nahum",
            "Habakkuk",
            "Zephaniah",
            "Haggai",
            "Zechariah",
            "Malachi",
        ]

        new_testament = [
            "Matthew",
            "Mark",
            "Luke",
            "John",
            "Acts",
            "Romans",
            "1 Corinthians",
            "2 Corinthians",
            "Galatians",
            "Ephesians",
            "Philippians",
            "Colossians",
            "1 Thessalonians",
            "2 Thessalonians",
            "1 Timothy",
            "2 Timothy",
            "Titus",
            "Philemon",
            "Hebrews",
            "James",
            "1 Peter",
            "2 Peter",
            "1 John",
            "2 John",
            "3 John",
            "Jude",
            "Revelation",
        ]

        # Get books the user has already read
        read_books = set()
        for entry in reading_history.entries:
            book = entry.reference.split()[0]
            read_books.add(book)

        # Combine with favorites to get a sense of preference
        user_books = set(favorite_books) | read_books

        recommendations = []

        # If user has read mostly Old Testament, recommend some New Testament and vice versa
        ot_count = sum(1 for book in user_books if book in old_testament)
        nt_count = sum(1 for book in user_books if book in new_testament)

        if ot_count > nt_count:
            # Recommend New Testament books similar to their OT interests
            if "Psalms" in user_books or "Proverbs" in user_books:
                candidates = ["James", "Hebrews", "Matthew"]
            elif "Genesis" in user_books:
                candidates = ["John", "Romans", "Hebrews"]
            else:
                candidates = random.sample(new_testament, min(5, len(new_testament)))
        else:
            # Recommend Old Testament books similar to their NT interests
            if "Romans" in user_books or "Galatians" in user_books:
                candidates = ["Isaiah", "Deuteronomy", "Exodus"]
            elif "Revelation" in user_books:
                candidates = ["Daniel", "Ezekiel", "Zechariah"]
            else:
                candidates = random.sample(old_testament, min(5, len(old_testament)))

        # Filter out books they've already read
        recommendations = [book for book in candidates if book not in user_books]

        # If we don't have enough recommendations, add some random ones
        while len(recommendations) < 5:
            all_books = old_testament + new_testament
            random_book = random.choice(all_books)
            if random_book not in recommendations and random_book not in user_books:
                recommendations.append(random_book)

        return recommendations[:5]  # Return top 5

    async def _recommend_topics(self, interests: List[TopicInterest]) -> List[str]:
        """
        Generate topic recommendations based on user interests.

        Args:
            interests: List of user's topic interests

        Returns:
            List of recommended topics
        """
        # List of potential biblical topics
        all_topics = [topic.value for topic in TopicInterest]

        # User's current interests
        user_interests = [interest.value for interest in interests]

        # Create topic relationships for recommendation
        topic_relationships = {
            "love": ["forgiveness", "relationships", "grace", "joy"],
            "faith": ["hope", "spiritual_growth", "salvation", "prayer"],
            "hope": ["joy", "peace", "faith", "healing"],
            "forgiveness": ["grace", "relationships", "peace", "love"],
            "prayer": ["spiritual_growth", "faith", "wisdom", "peace"],
            "salvation": ["grace", "faith", "love", "spiritual_growth"],
            "wisdom": ["spiritual_growth", "leadership", "faith", "relationships"],
            "peace": ["joy", "hope", "spiritual_growth", "healing"],
            "joy": ["peace", "hope", "love", "spiritual_growth"],
            "family": ["relationships", "love", "leadership", "wisdom"],
            "leadership": ["wisdom", "spiritual_growth", "family", "relationships"],
            "healing": ["hope", "peace", "prayer", "faith"],
            "grace": ["forgiveness", "love", "salvation", "faith"],
            "relationships": ["love", "forgiveness", "family", "wisdom"],
            "spiritual_growth": ["faith", "wisdom", "prayer", "joy"],
        }

        # Start with topics related to user interests
        recommendations = []
        for interest in user_interests:
            if interest in topic_relationships:
                recommendations.extend(topic_relationships[interest])

        # Filter out topics they're already interested in
        recommendations = [
            topic for topic in recommendations if topic not in user_interests
        ]

        # Deduplicate
        recommendations = list(dict.fromkeys(recommendations))

        # If we don't have enough recommendations, add some random ones
        while len(recommendations) < 5:
            random_topic = random.choice(all_topics)
            if (
                random_topic not in recommendations
                and random_topic not in user_interests
            ):
                recommendations.append(random_topic)

        return recommendations[:5]  # Return top 5

    async def _recommend_daily_verses(
        self, interests: List[TopicInterest]
    ) -> List[str]:
        """
        Generate daily verse recommendations based on user interests.

        Args:
            interests: List of user's topic interests

        Returns:
            List of recommended verses
        """
        # Sample verses for different topics
        topic_verses = {
            "love": [
                "John 3:16",
                "1 Corinthians 13:4-7",
                "Romans 5:8",
                "1 John 4:7-8",
                "Ephesians 5:2",
            ],
            "faith": [
                "Hebrews 11:1",
                "Romans 10:17",
                "Mark 11:22-24",
                "James 2:14-26",
                "Ephesians 2:8-9",
            ],
            "hope": [
                "Romans 15:13",
                "Jeremiah 29:11",
                "Psalm 39:7",
                "Hebrews 6:19",
                "Titus 2:13",
            ],
            "forgiveness": [
                "Ephesians 4:31-32",
                "Matthew 6:14-15",
                "Colossians 3:13",
                "Luke 6:37",
                "1 John 1:9",
            ],
            "prayer": [
                "Philippians 4:6-7",
                "1 Thessalonians 5:16-18",
                "James 5:16",
                "Matthew 6:9-13",
                "Mark 11:24",
            ],
            "salvation": [
                "Romans 10:9-10",
                "Acts 4:12",
                "Ephesians 2:8-9",
                "Titus 3:5",
                "John 14:6",
            ],
            "wisdom": [
                "Proverbs 9:10",
                "James 1:5",
                "Proverbs 3:13-18",
                "Ecclesiastes 7:12",
                "Colossians 3:16",
            ],
            "peace": [
                "John 14:27",
                "Isaiah 26:3",
                "Philippians 4:7",
                "Romans 15:13",
                "Psalm 29:11",
            ],
            "joy": [
                "Psalm 16:11",
                "Romans 15:13",
                "John 15:11",
                "Galatians 5:22-23",
                "Nehemiah 8:10",
            ],
            "family": [
                "Proverbs 22:6",
                "Ephesians 6:1-4",
                "Psalm 133:1",
                "Proverbs 15:20",
                "Colossians 3:20-21",
            ],
            "leadership": [
                "Proverbs 11:14",
                "1 Timothy 3:1-7",
                "Mark 10:42-45",
                "Titus 1:7-9",
                "Hebrews 13:7",
            ],
            "healing": [
                "Psalm 147:3",
                "Jeremiah 17:14",
                "James 5:14-15",
                "Exodus 15:26",
                "Isaiah 53:5",
            ],
            "grace": [
                "Ephesians 2:8-9",
                "2 Corinthians 12:9",
                "John 1:16",
                "Hebrews 4:16",
                "Romans 3:23-24",
            ],
            "relationships": [
                "Proverbs 27:17",
                "Ecclesiastes 4:9-12",
                "Romans 12:10",
                "1 Peter 4:8",
                "Colossians 3:12-14",
            ],
            "spiritual_growth": [
                "2 Peter 3:18",
                "Philippians 1:6",
                "Ephesians 4:15",
                "Colossians 2:6-7",
                "2 Corinthians 3:18",
            ],
        }

        # Default verses (in case user has no interests)
        default_verses = [
            "Psalm 23:1-3",
            "John 3:16",
            "Philippians 4:13",
            "Jeremiah 29:11",
            "Romans 8:28",
        ]

        # Get user's interests
        user_interests = [interest.value for interest in interests]

        if not user_interests:
            return default_verses

        recommendations = []

        # Add verses related to user's interests
        for interest in user_interests:
            if interest in topic_verses:
                # Add 1-2 verses for each interest
                recommendations.extend(
                    random.sample(
                        topic_verses[interest], min(2, len(topic_verses[interest]))
                    )
                )

        # If we don't have enough recommendations, add some default ones
        while len(recommendations) < 5:
            random_verse = random.choice(default_verses)
            if random_verse not in recommendations:
                recommendations.append(random_verse)

        return recommendations[:5]  # Return top 5

    async def cleanup(self):
        """Clean up resources."""
        logger.info("Cleaning up UserProfileAgent resources")
        if hasattr(self, "profile_cache") and self.profile_cache:
            await self.profile_cache.close()
        if hasattr(self, "history_cache") and self.history_cache:
            await self.history_cache.close()
