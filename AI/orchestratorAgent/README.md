# Orchestrator Agent

The Orchestrator Agent is the central coordinator for the Comforter AI system, responsible for routing requests to appropriate AI agents and orchestrating multi-agent interactions.

## Overview

The OrchestratorAgent serves as the main entry point for all AI functionality in the Comforter system. It intelligently routes requests to specialized agents based on request type and coordinates complex multi-agent workflows.

## Features

- **Request Routing**: Automatically routes requests to appropriate specialized agents
- **Multi-Agent Orchestration**: Coordinates interactions between multiple AI agents
- **Context Management**: Maintains conversation context across agent interactions
- **Response Aggregation**: Combines responses from multiple agents into coherent results
- **Error Handling**: Robust error handling with fallback responses
- **API Integration**: Seamless integration with FastAPI endpoints

## Architecture

```
OrchestratorAgent
├── Agent Registration
├── Request Processing
├── Response Coordination
├── Context Management
└── API Integration
```

## Available Agents

The orchestrator manages the following specialized agents:

1. **Scripture Search Agent** - Semantic Bible verse search
2. **Chatbot Agent** - Conversational AI assistant
3. **Devotional Creator Agent** - Personalized devotional generation
4. **Prayer Assistant Agent** - Prayer generation and guidance
5. **Commentary Agent** - Biblical commentary and interpretation
6. **Study Guide Agent** - Study material creation
7. **User Profile Agent** - User preference management
8. **Web Search Agent** - External resource discovery

## Request Types

The orchestrator handles the following request types:

- `SCRIPTURE_SEARCH` - Bible verse searches
- `CONVERSATION` - Chat interactions
- `DEVOTIONAL_CREATION` - Devotional generation
- `PRAYER_GENERATION` - Prayer creation
- `COMMENTARY` - Biblical commentary
- `STUDY_GUIDE` - Study guide creation
- `USER_PROFILE` - Profile management
- `WEB_SEARCH` - External searches
- `MULTI_AGENT` - Complex multi-agent requests

## Usage

### Basic Usage

```python
from orchestratorAgent.orchestrator_agent import OrchestratorAgent, RequestType

# Initialize orchestrator
orchestrator = OrchestratorAgent()

# Process a scripture search request
request = {
    "type": RequestType.SCRIPTURE_SEARCH,
    "query": "love and forgiveness",
    "limit": 5,
    "user_id": "user123"
}

response = await orchestrator.process_request(request)
```

### API Integration

```python
# The orchestrator integrates seamlessly with the FastAPI service
orchestrator_request = {
    "type": RequestType.CONVERSATION,
    "message": "How can I grow closer to God?",
    "user_id": "user123",
    "conversation_id": "conv456",
    "context": {}
}

response = await orchestrator.process_request(orchestrator_request)
```

### Multi-Agent Requests

```python
# Complex requests that require multiple agents
request = {
    "type": RequestType.MULTI_AGENT,
    "query": "Create a study plan about faith",
    "user_id": "user123",
    "requested_agents": ["study_guide", "scripture_search", "devotional"],
    "context": {"difficulty": "intermediate"}
}

response = await orchestrator.process_request(request)
```

## Request Format

### Standard Request

```python
{
    "type": RequestType,           # Required: Type of request
    "user_id": str,               # Required: User identifier
    "query": str,                 # Optional: Query text
    "message": str,               # Optional: Chat message
    "context": dict,              # Optional: Additional context
    "conversation_id": str,       # Optional: Conversation identifier
    # ... other type-specific fields
}
```

### Response Format

```python
{
    "success": bool,              # Request success status
    "response": str,              # Main response message
    "agents_used": list,          # Agents involved in processing
    "processing_time": float,     # Time taken to process
    "suggested_actions": list,    # Suggested follow-up actions
    # ... agent-specific responses
}
```

## Agent-Specific Responses

The orchestrator returns specialized response fields based on the agents used:

### Scripture Search Response
```python
{
    "scripture_search_response": {
        "verses": [
            {
                "reference": "John 3:16",
                "text": "For God so loved the world...",
                "relevance": 0.95
            }
        ]
    }
}
```

### Chatbot Response
```python
{
    "chatbot_response": {
        "response": "I'd be happy to help you...",
        "conversation_id": "conv123"
    }
}
```

### Devotional Response
```python
{
    "devotional_response": {
        "title": "Walking in Faith",
        "content": "Today's reflection...",
        "scripture_references": ["Hebrews 11:1"],
        "prayer": "Heavenly Father...",
        "reflection_questions": ["How has faith..."]
    }
}
```

## Configuration

The orchestrator can be configured through environment variables:

```bash
# Agent timeouts
AGENT_TIMEOUT=30

# Response limits
MAX_RESPONSE_LENGTH=2000

# Logging level
LOG_LEVEL=INFO
```

## Error Handling

The orchestrator provides robust error handling:

```python
try:
    response = await orchestrator.process_request(request)
except Exception as e:
    # Fallback response provided
    logger.error(f"Orchestration error: {e}")
    return {
        "success": False,
        "response": "I'm experiencing some difficulty right now. Please try again.",
        "error": str(e)
    }
```

## Development

### Adding New Agents

1. Create your agent class inheriting from `BaseAgent`
2. Register it with the orchestrator:

```python
def register_agents(self):
    # ...existing agents...
    self.agents["new_agent"] = NewAgent()
```

3. Add request type mapping:

```python
def _get_agent_for_request(self, request_type: RequestType) -> str:
    agent_mapping = {
        # ...existing mappings...
        RequestType.NEW_TYPE: "new_agent"
    }
```

### Testing

```python
# Run example usage
python example.py

# Test specific functionality
python -m pytest tests/test_orchestrator.py
```

## Performance

- **Request Processing**: ~200-500ms average
- **Multi-Agent Coordination**: ~1-2s for complex requests
- **Memory Usage**: ~50-100MB per instance
- **Concurrent Requests**: Supports async processing

## Monitoring

The orchestrator provides metrics for:

- Request counts by type
- Processing times
- Agent utilization
- Error rates
- Response quality metrics

## Security

- Request validation and sanitization
- Agent isolation and sandboxing
- Rate limiting integration
- User authentication verification
- Context data protection

## Dependencies

- Python 3.8+
- asyncio for async processing
- Individual agent dependencies
- Logging and monitoring utilities

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement your changes
4. Add tests for new functionality
5. Submit a pull request

## Support

For questions or issues:
- Create an issue in the repository
- Check the documentation
- Review existing agent implementations
- Test with the example scripts

## Changelog

### v1.0.0
- Initial orchestrator implementation
- All 8 agents integrated
- API request/response handling
- Multi-agent coordination
- Error handling and fallbacks
- Performance optimizations
