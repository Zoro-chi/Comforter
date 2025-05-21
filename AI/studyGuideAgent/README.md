# Study Guide Agent

The `StudyGuideAgent` is a specialized AI component within the Comforter AI service designed to generate comprehensive and insightful Bible study guides. It assists users in deepening their understanding of scripture by providing structured outlines, historical context, key thematic explorations, reflection questions, and practical application points.

## Features

- **Flexible Input**: Accepts requests based on specific Bible books, chapters, verse ranges, or general topics/themes.
- **Customizable Content**: Allows users to specify desired guide length (short, medium, long) and audience level (beginner, intermediate, advanced).
- **Rich Output**: Generates study guides that can include:
    - A clear title and introduction.
    - Primary scripture references and their text (using a preferred translation).
    - A structured outline of the passage or topic.
    - Historical and cultural context.
    - Identification and explanation of key themes.
    - Detailed analysis or commentary.
    - Thought-provoking reflection questions for personal or group study.
    - Practical application points for daily life.
    - A concluding summary.
    - Suggestions for further study.
- **Scripture Integration**: Leverages the `ScriptureSearchAgent` to fetch accurate Bible verse texts.
- **LLM-Powered Generation**: Utilizes a Large Language Model (e.g., Llama 4 Scout via Groq) for generating the core content of the study guide, ensuring theological soundness and engaging material.
- **Caching**: Implements Redis caching for generated study guides to improve performance and reduce redundant computations for common requests.
- **Rate Limiting**: Protects the LLM backend from excessive requests.

## Core Components

1.  **`StudyGuideRequest` (Pydantic Model)**: Defines the input structure for requesting a study guide. Includes fields like `book`, `chapter`, `verses`, `topic`, `theme`, `audience_level`, `guide_length`, `preferred_translation`, and flags for including specific sections (e.g., `include_historical_context`).
2.  **`StudyGuideResponse` (Pydantic Model)**: Defines the output structure for a generated study guide. Contains fields for all the components listed in the "Rich Output" feature above.
3.  **`StudyGuideAgent` (Class)**:
    *   `__init__(self, config)`: Initializes the agent, LLM client, `ScriptureSearchAgent`, caches, and rate limiter.
    *   `execute(self, request, user_id)`: Main entry point. Can handle a `StudyGuideRequest` object or a natural language string (which would be parsed into a request).
    *   `process(self, request)`: Core logic for generating the study guide. This involves:
        *   Checking the cache for an existing guide.
        *   Determining the scripture focus.
        *   Fetching scripture texts.
        *   Constructing a detailed prompt for the LLM.
        *   Calling the LLM to generate the study guide content (ideally as structured JSON).
        *   Parsing the LLM's response.
        *   Populating the `StudyGuideResponse` object.
        *   Caching the newly generated guide.
    *   `_determine_scripture_focus(self, request)`: Identifies the primary Bible passage(s) or topic.
    *   `_fetch_scripture_texts(self, references, translation)`: Retrieves verse texts using `ScriptureSearchAgent`.
    *   `_construct_llm_prompt(self, request, scripture_focus_prompt)`: Builds the comprehensive prompt for the LLM, instructing it on the desired structure (JSON) and content.
    *   `_parse_llm_response(self, llm_output, request)`: Parses the (ideally JSON) string from the LLM into a Python dictionary and populates the response fields. Includes error handling for JSON parsing.
    *   `_generate_cache_key(self, request)`: Creates a unique key for caching based on request parameters.
    *   `cleanup(self)`: Closes cache connections and other resources.

## Usage Example

```python
import asyncio
from studyGuideAgent import StudyGuideAgent, StudyGuideRequest

async def main():
    agent = StudyGuideAgent()

    # Example: Request a study guide for John 3:16-18
    request = StudyGuideRequest(
        user_id="test_user_sg",
        book="John",
        chapter=3,
        verses="16-18",
        preferred_translation="NIV",
        audience_level="beginner",
        guide_length="short",
        include_historical_context=True,
        include_key_themes=True,
        include_reflection_questions=True,
        include_application_points=True
    )

    try:
        response = await agent.execute(request)

        if response.success:
            print(f"Title: {response.title}")
            print(f"Introduction: {response.introduction}")
            if response.scripture_references:
                print(f"Scripture References: {response.scripture_references}")
            # ... print other parts of the study guide ...
            if response.reflection_questions:
                print("\nReflection Questions:")
                for q in response.reflection_questions:
                    print(f"- {q}")
        else:
            print(f"Error generating study guide: {response.error}")

    finally:
        await agent.cleanup()

if __name__ == "__main__":
    asyncio.run(main())
```

## Workflow

1.  A client (e.g., the Orchestrator Agent or a direct API call) sends a `StudyGuideRequest` to the `StudyGuideAgent`.
2.  The agent checks its cache for a pre-existing guide matching the request.
3.  If not cached, it determines the scripture focus (e.g., "John 3:16-18" or "Topic: Forgiveness").
4.  It fetches the text for the identified scriptures using the `ScriptureSearchAgent`.
5.  A detailed prompt is constructed, instructing the LLM on the desired content, structure (JSON), audience level, and length.
6.  The LLM processes the prompt and returns the study guide content, ideally as a JSON string.
7.  The agent parses this JSON response, handling potential errors.
8.  The parsed data is used to populate a `StudyGuideResponse` object.
9.  The new guide is stored in the cache.
10. The `StudyGuideResponse` is returned to the client.

## Dependencies

-   `BaseAgent` from `baseAgent.base_agent`
-   `CacheManager` and `RateLimiter` from `utils.redis`
-   `ScriptureSearchAgent` for fetching scripture texts.
-   `groq` client for interacting with the LLM.
-   `pydantic` for data validation and settings management.
-   Standard Python libraries (`asyncio`, `os`, `sys`, `json`, `re`, `logging`).

## Future Enhancements

-   **Natural Language Request Parsing**: Implement robust LLM-based parsing for string inputs to the `execute` method, allowing users to ask for study guides in a conversational way (e.g., "Can you give me a study guide on the Sermon on the Mount for a small group?").
-   **Interactive Study**: Allow for follow-up questions or requests to elaborate on specific sections of the generated guide.
-   **More Granular Caching**: Cache individual sections of a study guide if feasible.
-   **User Profile Integration**: Tailor study guide complexity, theological perspectives, or suggested application points based on `UserProfileAgent` data.
-   **Multi-translation Support**: Allow comparison of verses in different translations within the guide.
-   **Export Formats**: Offer options to export study guides in formats like PDF or Markdown.
