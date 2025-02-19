# AI-Service
This is the AI service for the Comforter app, which provides AI-driven features such as search, Q&A, personalized devotionals, and verse explanations. The AI service is responsible for processing and generating content using various AI models.

## Responsibilities
The AI service is responsible for the following tasks:
- **AI-Powered Search & Q&A** – Process natural language queries and provide scripture-backed responses.
- **Personalized Devotionals** – Generate devotionals based on user preferences and reading habits.
- **Verse Explanation & Commentary** – Provide historical, theological, and contextual insights for scriptures.
- **Speech Processing** – Convert speech to text and text to speech for voice interaction features.
- **Recommendation Systems** – Suggest relevant verses, devotionals, and study materials.

## Tech Stack
The AI service uses the following technologies:
- **Framework**: Python with FASTAPI
- **AI Models**: Hugging Face Transformers
- **NLP**: SpaCy, NLTK
- **Speech Processing**: Amazon Transcribe(Speech-to-Text), Amazon Polly for Text-to-Speech
- **Database**: MongoDB for storing AI-generated content
- **API Requests**: Requests library for making HTTP requests
- **Containerization**: Docker

## Endpoints
The AI service exposes the following endpoints:

### AI-Powered Search
- POST `/api/ai/search`
  - Request: `{ "query": "string" }`
  - Response: `{ "results": [ { "verseId": "string", "text": "string" } ] }`

### Personalized Devotionals
- GET `/api/ai/devotionals/:userId`
  - Response: `{ "devotionals": [ { "title": "string", "content": "string" } ] }`

### Verse Explanation
- GET `/api/ai/explanation/:verseId`
  - Response: `{ "explanation": "string" }`

### Speech Processing
- POST `/api/ai/speech-to-text`
  - Request: `{ "audio": "base64-encoded-audio" }`
  - Response: `{ "text": "string" }`
- POST `/api/ai/text-to-speech`
  - Request: `{ "text": "string" }`
  - Response: `{ "audio": "base64-encoded-audio" }`