# Comforter AI

**✅ Backend Integration Complete | 🎯 Frontend Development Ready**

Comforter is an AI-powered spiritual## 🎨 Frontend Development Ready

### Recommended Screens for UI/UX Design
1. **Welcome/Login Screen** - User authentication and onboarding
2. **Home Dashboard** - Quick access to all AI features
3. **AI Chat Screen** - Real-time messaging interface
4. **Scripture Search** - Biblical text search and results
5. **Devotionals/Prayers** - Generated content viewing and management
6. **User Profile/Settings** - Account management and preferences

### Design Guidelines
- **Theme**: Minimalist Christian-inspired design
- **Colors**: Soft, calming palette with warm accents
- **Experience**: Focus on spiritual comfort and ease of use

## 📁 Project Structure

```
/Comforter
├── AI/                     # FastAPI AI Service (✅ Complete)
│   ├── api/               # Main FastAPI application
│   ├── orchestratorAgent/ # AI orchestration logic
│   ├── [8 AI Agents]/    # Specialized AI functionality
│   └── utils/             # Shared utilities and authentication
├── Backend/               # Node.js Express Server (✅ Complete)
│   ├── src/
│   │   ├── routes/       # API routes and AI proxy
│   │   ├── services/     # WebSocket and business logic
│   │   ├── middleware/   # Authentication and validation
│   │   └── ...
└── Frontend/              # React Native App (🎯 In Development)
    └── [To be implemented]
```

## 🔧 Environment Configuration

### Backend (.env)
```bash
AI_SERVICE_URL=http://localhost:8888  # Development
AI_SERVICE_URL=http://ai-service:8888 # Docker
AI_SERVICE_TIMEOUT=30000
JWT_SECRET=your-jwt-secret
MONGODB_URI=mongodb://localhost:27017/comforter
SQL_URI=postgres://user:pass@localhost:5432/comforter
```

### AI Service (.env)
```bash
OPENAI_API_KEY=your-openai-key
QDRANT_URL=http://localhost:6333
REDIS_URL=redis://localhost:6379
DATABASE_URL=postgres://user:pass@localhost:5432/comforter
```

## 📚 Documentation

- **AI Service**: `AI/api/README.md` - Complete API documentation
- **WebSocket Integration**: `Backend/WEBSOCKET_COMPLETION_SUMMARY.md`
- **Project Status**: `todo` - Detailed development progress

## 🧪 Testing

### WebSocket Integration Test
```bash
cd Backend
node test_docker_environment.js
```

### AI Service Health Check
```bash
curl http://localhost:8888/health
curl http://localhost:8888/docs  # API documentation
```

## 🚀 Development Roadmap

### ✅ Completed (Phase 1 & 2)
- AI Service Infrastructure with 8 specialized agents
- Node.js Backend with complete AI proxy integration
- WebSocket real-time chat functionality
- JWT authentication and rate limiting
- Docker containerization and testing
- Comprehensive documentation

### 🎯 Current Phase (Phase 3)
- Frontend React Native development
- UI/UX design implementation
- WebSocket client integration
- Real-time chat interface

### 🔮 Future Phases
- Advanced features (typing indicators, presence)
- Message history and conversation persistence
- Production deployment and monitoring
- Mobile app store distributionuidance platform that provides real-time chat, scripture search, devotionals, prayers, and biblical commentary through intelligent AI agents. Built with a production-ready Node.js backend, FastAPI AI service, and WebSocket integration for seamless real-time communication.


## 🚀 Current Status

### ✅ Completed Infrastructure
- **AI Service**: 8 specialized AI agents with orchestrator (FastAPI on port 8888)
- **Backend**: Node.js Express server with complete AI proxy (port 3000)
- **WebSocket**: Real-time chat integration with JWT authentication
- **Docker**: Production-ready containerized environment
- **Testing**: Comprehensive end-to-end integration testing

### 🎯 Next Phase: Frontend Development
- React Native/Frontend integration with WebSocket endpoints
- UI/UX implementation with Christian-inspired design
- Real-time chat interface development

## Features

### 🤖 AI-Powered Core Features
- **Real-Time AI Chat** – WebSocket-based instant messaging with spiritual AI guidance
- **Scripture Search** – Natural language search through biblical texts
- **Personalized Devotionals** – AI-generated daily devotionals and reflections
- **Prayer Assistant** – Guided prayer generation and spiritual support
- **Biblical Commentary** – AI-powered verse explanations and theological insights
- **Study Guides** – Intelligent study material generation

### 🔧 Technical Features
- **JWT Authentication** – Secure user authentication with token-based access
- **Rate Limiting** – Redis-based request throttling and user protection
- **WebSocket Proxy** – Real-time bidirectional communication
- **Microservices Architecture** – Scalable Node.js backend with FastAPI AI service
- **Docker Environment** – Complete containerized deployment solution

## 🏗️ Architecture

### Production-Ready Infrastructure
```
Frontend (React Native) 
    ↓ WebSocket/HTTP
Backend (Node.js + Express)
    ↓ HTTP Proxy + WebSocket
AI Service (FastAPI + 8 Agents)
    ↓ Database Access
Databases (PostgreSQL + MongoDB + Redis + Qdrant)
```

### Key Components
- **Frontend**: React Native mobile application (in development)
- **Backend**: Node.js/Express proxy server with WebSocket support
- **AI Service**: FastAPI service with 8 specialized AI agents
- **WebSocket Service**: Real-time chat with JWT authentication
- **Databases**: PostgreSQL, MongoDB, Redis (rate limiting), Qdrant (vector storage)

### AI Agents
1. **Scripture Search Agent** - Biblical text search and retrieval
2. **Chatbot Agent** - Real-time spiritual conversation
3. **Devotional Creator Agent** - Daily devotional generation
4. **Prayer Assistant Agent** - Guided prayer creation
5. **Commentary Agent** - Biblical commentary and explanation
6. **Study Guide Agent** - Study material generation
7. **User Profile Agent** - Personalization and preferences
8. **Web Search Agent** - External content integration

## 🚀 Quick Start

### Docker Environment (Recommended)
```bash
cd /Users/zoro/Desktop/JR/Projects/Comforter
docker-compose up --build

# Services will be available at:
# Backend: http://localhost:3000
# AI Service: http://localhost:8888
# WebSocket: ws://localhost:3000/ws/chat
```

### Local Development
```bash
# Terminal 1 - Start AI Service
cd AI
conda activate .venv/
python api/main.py

# Terminal 2 - Start Backend
cd Backend
npm install
npm run dev

# Terminal 3 - Test WebSocket
cd Backend
node test_docker_environment.js
```

## 📡 API Endpoints

### Backend Proxy Routes
- `POST /api/ai/chat` - AI chat messages
- `POST /api/ai/scripture/search` - Scripture search
- `POST /api/ai/devotionals/generate` - Generate devotionals
- `POST /api/ai/prayers/generate` - Generate prayers
- `POST /api/ai/commentary/generate` - Generate commentary
- `POST /api/ai/study-guides/generate` - Generate study guides
- `GET /api/ai/health` - AI service health check

### WebSocket Endpoints
- `ws://localhost:3000/ws/chat?token=JWT_TOKEN` - Real-time chat

### Authentication
All endpoints require JWT Bearer token authentication:
```javascript
Authorization: Bearer <your-jwt-token>
```



## 🤝 Contributing

We welcome contributions from developers, AI researchers, theologians, and UI/UX designers. Whether you want to:

- **Developers**: Enhance backend functionality, add new AI agents, or improve WebSocket features
- **Frontend Developers**: Build the React Native interface and implement WebSocket client
- **Designers**: Create beautiful, spiritual UI/UX designs in Figma
- **Theologians**: Improve AI responses and biblical accuracy
- **Testers**: Help test functionality and report issues

Feel free to submit issues, feature requests, or pull requests.

## 📞 Support & Contact

- **Issues**: Use GitHub Issues for bug reports and feature requests
- **Documentation**: Check the `todo` file for current development status
- **Testing**: Run the test scripts in the Backend directory for integration testing

---

**Last Updated**: June 9, 2025  
**Status**: Backend & WebSocket Integration Complete ✅ | Frontend Development Ready 🎯

Built with ❤️ for spiritual growth and community
