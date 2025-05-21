# Prayer Assistant Agent

The Prayer Assistant Agent helps users create personalized, scripture-based prayers for various situations and needs. This agent leverages natural language processing to generate prayers that feel personal, authentic, and biblically grounded.

## Features

- Generate prayers for different purposes (gratitude, intercession, petition, etc.)
- Process natural language prayer requests with intelligent parsing
- Incorporate relevant scripture references
- Customize prayer style and length
- Support for prayer templates and structures
- Caching of previously generated prayers for improved performance

## Usage Example

### Structured Request

```python
import asyncio
from prayerAssistantAgent import PrayerAssistantAgent, PrayerRequest, PrayerPreferences

async def generate_prayer():
    # Initialize the agent
    agent = PrayerAssistantAgent()
    
    try:
        # Create a prayer request
        request = PrayerRequest(
            type="gratitude",
            topics=["health", "family"],
            context="Thankful for recovery from illness and family support",
            preferences=PrayerPreferences(
                style="conversational",
                length="medium",
                include_scripture=True
            )
        )
        
        # Execute the request
        response = await agent.execute(request)
        
        # Print the prayer
        print(f"Title: {response.title}")
        print(response.prayer_text)
        print("Scripture References:")
        for ref in response.scripture_references:
            print(f"- {ref}")
            
    finally:
        # Clean up resources
        await agent.cleanup()
```

### Natural Language Input

The agent can also process natural language prayer requests directly:

```python
async def generate_prayer_from_text():
    # Initialize the agent
    agent = PrayerAssistantAgent()
    
    try:
        # Natural language prayer request
        prayer_request = "I need God's guidance for a difficult decision about my career change."
        
        # Execute the request directly with the string
        response = await agent.execute(prayer_request)
        
        # Print the prayer
        print(f"Prayer Type: {response.prayer_type}")
        print(f"Title: {response.title}")
        print(response.prayer_text)
        print("Scripture References:")
        for ref in response.scripture_references:
            print(f"- {ref}")
            
    finally:
        # Clean up resources
        await agent.cleanup()
```

## Natural Language Processing

The Prayer Assistant Agent can parse free-form user input into structured prayer requests:

```python
import asyncio
from prayerAssistantAgent import PrayerAssistantAgent

async def process_natural_language_request():
    # Initialize the agent
    agent = PrayerAssistantAgent()
    
    try:
        # User's natural language prayer request
        user_query = "I need guidance about whether I should move to a new city for work."
        
        # Parse the natural language request
        request = await agent.parse_natural_language_request(user_query)
        
        # Execute the request
        response = await agent.execute(request)
        
        # Print the prayer
        print(f"Title: {response.title}")
        print(response.prayer_text)
            
    finally:
        # Clean up resources
        await agent.cleanup()

# Run the example
asyncio.run(process_natural_language_request())
```

The `parse_natural_language_request` method:
- Identifies the appropriate prayer type (guidance, petition, gratitude, etc.)
- Extracts relevant topics from the user's input
- Uses the full query as context for generating a personalized prayer

## Prayer Types

The Prayer Assistant Agent supports these prayer types:

- **gratitude**: Prayers expressing thanks to God
- **petition**: Prayers asking God for personal needs
- **intercession**: Prayers on behalf of others
- **confession**: Prayers acknowledging sin or shortcomings
- **praise**: Prayers glorifying God for who He is
- **guidance**: Prayers seeking wisdom or direction
- **lament**: Prayers expressing grief or sorrow
- **surrender**: Prayers yielding to God's will
- **blessing**: Prayers invoking God's favor upon someone
- **general**: General prayers covering multiple aspects

## Prayer Preferences

Customize prayers with these preferences:

- **style**: The tone or style of the prayer
  - conversational (default)
  - formal
  - poetic
  - contemplative
  - reflective
  - liturgical

- **length**: The desired length of the prayer
  - short: ~300 words
  - medium: ~500 words (default)
  - long: ~750 words

- **include_scripture**: Whether to include Bible verses (default: true)

## Implementation Details

The Prayer Assistant Agent uses:

- Llama 4 Scout (17Bx16E) LLM via Groq API for prayer generation
- Redis for caching previously generated prayers
- Integration with the Scripture Search Agent for finding relevant Bible verses
- Rate limiting to manage API usage

## Dependencies

- ScriptureSearchAgent for finding relevant Bible verses
- Redis for caching
- Groq API for LLM access
