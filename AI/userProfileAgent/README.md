# User Profile Agent

The User Profile Agent is a core component of the Comforter AI application that manages user preferences and reading history. It enables personalization features across the application by providing data to other agents.

## Features

- **User Preferences Management**: Store and retrieve user preferences for Bible translations, favorite books, topics of interest, reading levels, and UI/accessibility settings.
- **Reading History Tracking**: Record and analyze user reading patterns, bookmarks, and engagement metrics.
- **Personalized Recommendations**: Generate recommendations for books, topics, and daily verses based on user preferences and reading history.
- **User Statistics**: Calculate reading streaks, most-read books, reading patterns, and other engagement metrics.
- **Redis Integration**: Efficient storage and retrieval of user profile data with appropriate caching strategies.

## Usage

The agent follows the standard BaseAgent pattern and can be used as follows:

```python
from userProfileAgent import UserProfileAgent, UserProfileRequest, ProfileOperationType

# Initialize the agent
agent = UserProfileAgent()

# Create a request
request = UserProfileRequest(
    operation=ProfileOperationType.GET_PROFILE,
    user_id="user123"
)

# Execute the request
response = await agent.execute(request)

# Process the response
if response.success:
    print(f"User preferences: {response.preferences}")
    print(f"Reading history: {response.reading_history}")
else:
    print(f"Error: {response.error}")
```

## Available Operations

The UserProfileAgent supports the following operations:

1. `GET_PROFILE`: Retrieve a user's complete profile with preferences and reading history summary
2. `UPDATE_PREFERENCES`: Update specific user preferences
3. `RECORD_READING`: Record a new reading entry in the user's history
4. `GET_READING_HISTORY`: Retrieve detailed reading history with filtering options
5. `GET_RECOMMENDATIONS`: Generate personalized recommendations based on profile data
6. `GET_STATS`: Calculate and retrieve user statistics and reading patterns

## Data Models

### UserPreferences

```python
class UserPreferences(BaseModel):
    preferred_translation: Optional[str] = "KJV"
    favorite_books: Optional[List[str]] = []
    topics_of_interest: Optional[List[TopicInterest]] = []
    reading_level: Optional[ReadingLevel] = ReadingLevel.INTERMEDIATE
    content_length_preference: Optional[str] = "medium"  # short, medium, or long
    devotional_frequency: Optional[str] = "daily"  # daily, weekly
    notification_preferences: Optional[Dict[str, bool]] = {}
    accessibility_settings: Optional[Dict[str, Any]] = {}
    theological_leaning: Optional[str] = None  # e.g., "reformed", "charismatic"
```

### ReadingHistory

```python
class ReadingHistory(BaseModel):
    entries: List[ReadingEntry] = []
    recent_searches: Optional[List[str]] = []
    bookmarks: Optional[List[str]] = []
    highlights: Optional[Dict[str, str]] = {}  # reference -> highlight text
    most_read_books: Optional[Dict[str, int]] = {}  # book -> count
```

## Example

See `example_usage.py` for complete usage examples.

## Integration with Other Agents

The User Profile Agent is designed to work with other agents in the Comforter AI application:

- **DevotionalCreatorAgent**: Provides user preferences for personalized devotionals
- **ScriptureSearchAgent**: Provides reading history and bookmarks for contextual search
- **StudyGuideAgent**: Provides reading level and topics of interest for tailored study content
- **OrchestratorAgent**: Central coordinator that requests profile data for other agents
