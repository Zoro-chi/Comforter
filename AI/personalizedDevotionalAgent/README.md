# Personalized Devotional Creator Agent

The Personalized Devotional Creator Agent generates highly personalized daily devotions based on user preferences, reading habits, chat history, and spiritual journey data. This agent creates unique, tailored devotional content that speaks directly to each user's spiritual needs and growth areas.

## Features

- **Personalized Content**: Creates devotions based on user's spiritual tradition, communication style, and content focus preferences
- **Reading History Integration**: Considers user's recent scripture readings and favorite verses
- **Chat Context Awareness**: Incorporates themes from recent chat conversations and prayer requests
- **Adaptive Themes**: Generates devotions that address user's current spiritual questions and growth areas
- **Sermon Generation**: Optional sermon outline/full sermon generation feature
- **Multiple Formats**: Support for different devotional lengths and styles
- **Scripture Integration**: Automatically includes relevant verses in preferred translation

## Agent Architecture

### Core Components

1. **PersonalizationEngine**: Analyzes user data to determine themes and approach
2. **ContentGenerator**: Creates devotional text using AI with personalized prompts
3. **ScriptureSelector**: Chooses relevant Bible verses based on context
4. **SermonGenerator**: Optional component for creating sermon outlines/content
5. **QualityAssurance**: Ensures content aligns with user's spiritual tradition

### Request/Response Models

#### PersonalizedDevotionalRequest

```python
class PersonalizedDevotionalRequest(BaseModel):
    user_id: str
    user_preferences: Optional[Dict[str, Any]] = None
    reading_history: Optional[List[str]] = None
    recent_chat_topics: Optional[List[str]] = None
    prayer_requests: Optional[List[str]] = None
    current_life_season: Optional[str] = None
    preferred_themes: Optional[List[str]] = None
    length: str = "medium"
    include_sermon: bool = False
    custom_focus: Optional[str] = None
```

#### PersonalizedDevotionalResponse

```python
class PersonalizedDevotionalResponse(BaseModel):
    title: str
    scripture_references: List[str]
    devotional_text: str
    reflection_questions: List[str]
    prayer_points: List[str]
    sermon_content: Optional[SermonContent] = None
    personalization_notes: Optional[str] = None
    next_suggested_reading: Optional[List[str]] = None
```

## Usage Examples

### Basic Personalized Devotional

```python
from personalizedDevotionalAgent.personalized_devotional_agent import PersonalizedDevotionalAgent
from personalizedDevotionalAgent.schemas import PersonalizedDevotionalRequest

agent = PersonalizedDevotionalAgent()

request = PersonalizedDevotionalRequest(
    user_id="user123",
    user_preferences={
        "tradition": "protestant",
        "communication_style": "conversational",
        "content_focus": ["growth", "prayer"],
        "scripture_version": "ESV"
    },
    reading_history=["Psalm 23", "John 3:16", "Romans 8:28"],
    recent_chat_topics=["anxiety", "trust", "prayer life"],
    length="medium"
)

response = await agent.process_request_direct(request)
print(response.title)
print(response.devotional_text)
```

### With Sermon Generation

```python
request = PersonalizedDevotionalRequest(
    user_id="user123",
    user_preferences={
        "tradition": "catholic",
        "communication_style": "formal",
        "content_focus": ["scripture", "community"]
    },
    include_sermon=True,
    length="long"
)

response = await agent.process_request_direct(request)
print(response.sermon_content.outline)
print(response.sermon_content.full_sermon)
```

## Personalization Features

### Spiritual Tradition Integration

- **Protestant**: Emphasizes Scripture alone, personal relationship with Jesus
- **Catholic**: Includes Church teachings, saints, liturgical calendar
- **Orthodox**: Incorporates patristic wisdom, contemplative practices
- **Non-denominational**: Focuses on core Christian principles
- **Spiritual**: Universal spiritual principles without specific religious framework

### Communication Style Adaptation

- **Formal**: Traditional, reverent language with biblical terminology
- **Conversational**: Modern, relatable language as if talking to a friend
- **Gentle**: Nurturing, comforting tone for those needing encouragement

### Content Focus Areas

- **Scripture**: Deep biblical analysis and cross-references
- **Devotionals**: Rich spiritual applications and personal insights
- **Prayer**: Contemplative elements and prayer guidance
- **Community**: Fellowship and relationship themes
- **Growth**: Spiritual development and maturity focus
- **Comfort**: Healing, peace, and encouragement emphasis

## Integration with Chat History

The agent analyzes recent chat conversations to identify:

- **Recurring Questions**: Topics the user frequently asks about
- **Prayer Requests**: Current areas needing spiritual support
- **Growth Areas**: Themes indicating spiritual development needs
- **Emotional State**: Tone and sentiment requiring pastoral care
- **Scripture Interests**: Bible passages user has discussed

## Advanced Features

### Reading Pattern Analysis

- Tracks user's preferred Bible books and themes
- Identifies gaps in biblical knowledge for educational focus
- Suggests progressive reading plans aligned with spiritual growth

### Seasonal Adaptations

- Adjusts content for liturgical seasons (Advent, Lent, Easter)
- Considers personal seasons (new job, loss, celebration)
- Incorporates relevant holidays and spiritual observances

### Learning and Adaptation

- Improves personalization based on user feedback
- Tracks which themes resonate most with individual users
- Adapts writing style based on user engagement patterns

## API Integration

### Orchestrator Service

The agent integrates with the main orchestrator service through standard endpoints:

- `POST /ai/personalized-devotions/generate` - Generate personalized devotional
- `GET /ai/personalized-devotions/today` - Retrieve today's devotional
- `POST /ai/personalized-devotions/schedule` - Set up daily generation schedule

### Frontend Integration

Works seamlessly with the React Native frontend:

- Automatic user preference loading
- TTS integration for audio devotions
- Sharing and bookmarking capabilities
- Offline reading support

## Quality Assurance

### Content Standards

- Theologically sound according to user's tradition
- Pastorally sensitive to user's current situation
- Age-appropriate and culturally sensitive
- Grammatically correct and well-structured

### Safety Measures

- Content filtering for inappropriate material
- Theological review for doctrinal accuracy
- Emotional sensitivity screening
- Privacy protection for personal data

## Performance Considerations

- **Caching**: Frequently used scripture passages and themes
- **Async Processing**: Non-blocking generation for better UX
- **Rate Limiting**: Prevents API abuse while allowing normal usage
- **Error Handling**: Graceful fallbacks to general devotional content

## Development and Testing

### Unit Tests

- Individual component testing (PersonalizationEngine, ContentGenerator)
- Mock data for consistent testing scenarios
- Validation of personalization accuracy

### Integration Tests

- End-to-end devotional generation flow
- User preference integration testing
- Chat history analysis validation

### Quality Metrics

- User satisfaction ratings
- Engagement time with generated content
- Personalization accuracy scores
- Theological review feedback

## Future Enhancements

- **Multi-language Support**: Devotions in multiple languages
- **Audio Generation**: AI-generated audio devotions
- **Interactive Elements**: Embedded prayers and reflection prompts
- **Community Features**: Shared devotional experiences
- **Advanced Analytics**: Deeper spiritual growth tracking
- **Collaborative Devotions**: Family or small group personalized content

## Contributing

When contributing to this agent:

1. Follow the existing code structure and patterns
2. Add comprehensive tests for new features
3. Update documentation for any API changes
4. Ensure theological accuracy and sensitivity
5. Consider privacy implications of user data usage

## License

This agent is part of the Comforter application and follows the same licensing terms.
