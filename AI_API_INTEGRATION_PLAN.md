# Comforter AI API Integration Plan

## Overview
This document outlines the comprehensive plan for exposing the integrated Comforter AI agents through an API that works efficiently with React Native frontend, leveraging the existing Node.js backend infrastructure.

## Architecture Decision: Hybrid API Gateway Pattern

### Option 1: FastAPI Microservice + Node.js API Gateway (RECOMMENDED)
- **Python FastAPI Service**: Handles all AI processing (orchestrator + specialized agents)
- **Node.js Express Gateway**: Acts as main API gateway for React Native
- **Benefits**: 
  - Leverages existing Node.js infrastructure (auth, database, middleware)
  - Optimal performance for AI workloads in Python
  - Single entry point for React Native
  - Existing rate limiting, auth, and error handling

### Option 2: Direct FastAPI Integration
- Replace Node.js entirely with FastAPI
- **Drawbacks**: Requires rewriting all existing services

## Recommended Implementation: Option 1

## Phase 1: FastAPI AI Service

### 1.1 Core AI API Structure

```python
# /AI/api/main.py
from fastapi import FastAPI, HTTPException, Depends, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer
import asyncio
from typing import List, Dict, Any, Optional

from orchestratorAgent.orchestrator_agent import OrchestratorAgent
from utils.auth import verify_token
from utils.models import *

app = FastAPI(
    title="Comforter AI Service",
    description="AI-powered Bible study and spiritual guidance API",
    version="1.0.0"
)

# Initialize orchestrator (which manages all agents)
orchestrator = OrchestratorAgent()

# Middleware
app.add_middleware(CORSMiddleware, allow_origins=["*"])
security = HTTPBearer()
```

### 1.2 API Endpoints Design

#### Core AI Endpoints
```python
# Scripture Search
@app.post("/ai/scripture/search")
async def search_scripture(request: ScriptureSearchRequest, token: str = Depends(verify_token))

# Conversational AI (ChatBot + Orchestrator)
@app.post("/ai/chat")
async def chat(request: ChatRequest, token: str = Depends(verify_token))

# WebSocket for real-time conversation
@app.websocket("/ai/chat/ws/{user_id}")
async def websocket_chat(websocket: WebSocket, user_id: str, token: str)

# Devotional Generation
@app.post("/ai/devotionals/generate")
async def generate_devotional(request: DevotionalRequest, token: str = Depends(verify_token))

# Prayer Generation
@app.post("/ai/prayers/generate")
async def generate_prayer(request: PrayerRequest, token: str = Depends(verify_token))

# Commentary Generation
@app.post("/ai/commentary/generate")
async def generate_commentary(request: CommentaryRequest, token: str = Depends(verify_token))

# Study Guide Generation
@app.post("/ai/study-guides/generate")
async def generate_study_guide(request: StudyGuideRequest, token: str = Depends(verify_token))

# Multi-Agent Orchestration
@app.post("/ai/orchestrate")
async def orchestrate_request(request: OrchestrationRequest, token: str = Depends(verify_token))

# Agent Status & Health
@app.get("/ai/health")
async def health_check()

@app.get("/ai/agents/status")
async def get_agents_status(token: str = Depends(verify_token))
```

### 1.3 Request/Response Models

```python
# /AI/api/models.py
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime

class ScriptureSearchRequest(BaseModel):
    query: str
    limit: Optional[int] = 5
    context: Optional[str] = None
    user_id: str

class ChatRequest(BaseModel):
    message: str
    user_id: str
    conversation_id: Optional[str] = None
    context: Optional[Dict[str, Any]] = None

class DevotionalRequest(BaseModel):
    topic: Optional[str] = None
    verses: Optional[List[str]] = None
    user_preferences: Optional[Dict[str, Any]] = None
    user_id: str

class PrayerRequest(BaseModel):
    prayer_type: str  # thanksgiving, petition, intercession, etc.
    topic: Optional[str] = None
    verses: Optional[List[str]] = None
    user_id: str

class CommentaryRequest(BaseModel):
    verse_reference: str
    commentary_type: str  # theological, historical, practical
    user_id: str

class StudyGuideRequest(BaseModel):
    topic: str
    difficulty_level: str  # beginner, intermediate, advanced
    duration: Optional[str] = None  # daily, weekly, monthly
    user_id: str

class OrchestrationRequest(BaseModel):
    query: str
    user_id: str
    requested_agents: Optional[List[str]] = None
    context: Optional[Dict[str, Any]] = None
```

## Phase 2: Node.js API Gateway Integration

### 2.1 AI Service Proxy Routes

```typescript
// /Backend/src/routes/aiRoute.ts
import express from 'express';
import { RequestAuthourizer } from '../middleware/auth';
import { aiServiceProxy } from '../services/aiServiceProxy';
import { validateRequest } from '../middleware/validateRequest';
import { 
  ScriptureSearchSchema,
  ChatMessageSchema,
  DevotionalRequestSchema,
  PrayerRequestSchema,
  CommentaryRequestSchema,
  StudyGuideRequestSchema
} from '../dto/ai';

const router = express.Router();

// All AI routes require authentication
router.use(RequestAuthourizer);

// Scripture Search
router.post('/scripture/search', 
  validateRequest({ body: ScriptureSearchSchema }),
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.searchScripture({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Chat/Conversation
router.post('/chat',
  validateRequest({ body: ChatMessageSchema }),
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.chat({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Devotional Generation
router.post('/devotionals/generate',
  validateRequest({ body: DevotionalRequestSchema }),
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.generateDevotional({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Prayer Generation
router.post('/prayers/generate',
  validateRequest({ body: PrayerRequestSchema }),
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.generatePrayer({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Commentary Generation
router.post('/commentary/generate',
  validateRequest({ body: CommentaryRequestSchema }),
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.generateCommentary({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Study Guide Generation
router.post('/study-guides/generate',
  validateRequest({ body: StudyGuideRequestSchema }),
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.generateStudyGuide({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Multi-Agent Orchestration
router.post('/orchestrate',
  async (req, res, next) => {
    try {
      const result = await aiServiceProxy.orchestrate({
        ...req.body,
        user_id: req.user.id
      });
      res.json({ response: result });
    } catch (error) {
      next(error);
    }
  }
);

// Health Check
router.get('/health', async (req, res, next) => {
  try {
    const health = await aiServiceProxy.healthCheck();
    res.json({ response: health });
  } catch (error) {
    next(error);
  }
});

export default router;
```

### 2.2 AI Service Proxy Implementation

```typescript
// /Backend/src/services/aiServiceProxy.ts
import axios, { AxiosInstance } from 'axios';
import { logger } from '../utils/logger';
import { APIError } from '../utils/error/errors';

class AIServiceProxy {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: process.env.AI_SERVICE_URL || 'http://localhost:8000',
      timeout: 30000, // 30 seconds for AI operations
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor for logging
    this.client.interceptors.request.use(
      (config) => {
        logger.info(`AI Service Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        logger.error('AI Service Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => {
        logger.info(`AI Service Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        logger.error('AI Service Response Error:', error.response?.data || error.message);
        throw new APIError(
          error.response?.data?.detail || 'AI Service Error',
          error.response?.status || 500
        );
      }
    );
  }

  async searchScripture(request: any) {
    const response = await this.client.post('/ai/scripture/search', request);
    return response.data;
  }

  async chat(request: any) {
    const response = await this.client.post('/ai/chat', request);
    return response.data;
  }

  async generateDevotional(request: any) {
    const response = await this.client.post('/ai/devotionals/generate', request);
    return response.data;
  }

  async generatePrayer(request: any) {
    const response = await this.client.post('/ai/prayers/generate', request);
    return response.data;
  }

  async generateCommentary(request: any) {
    const response = await this.client.post('/ai/commentary/generate', request);
    return response.data;
  }

  async generateStudyGuide(request: any) {
    const response = await this.client.post('/ai/study-guides/generate', request);
    return response.data;
  }

  async orchestrate(request: any) {
    const response = await this.client.post('/ai/orchestrate', request);
    return response.data;
  }

  async healthCheck() {
    const response = await this.client.get('/ai/health');
    return response.data;
  }
}

export const aiServiceProxy = new AIServiceProxy();
```

## Phase 3: React Native Optimization Strategies

### 3.1 API Client Design for React Native

```typescript
// React Native API Client
class ComforterAPIClient {
  private baseURL: string;
  private token: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  // Optimized for React Native with retry logic
  async searchScripture(query: string, limit = 5) {
    return this.makeRequest('POST', '/api/ai/scripture/search', {
      query,
      limit,
    });
  }

  // Real-time chat with WebSocket fallback to HTTP
  async sendChatMessage(message: string, conversationId?: string) {
    return this.makeRequest('POST', '/api/ai/chat', {
      message,
      conversation_id: conversationId,
    });
  }

  // Background devotional generation
  async generateDevotional(topic?: string, verses?: string[]) {
    return this.makeRequest('POST', '/api/ai/devotionals/generate', {
      topic,
      verses,
    });
  }

  // Cached prayer generation
  async generatePrayer(type: string, topic?: string) {
    return this.makeRequest('POST', '/api/ai/prayers/generate', {
      prayer_type: type,
      topic,
    });
  }

  private async makeRequest(method: string, endpoint: string, data?: any) {
    const config = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.token && { Authorization: `Bearer ${this.token}` }),
      },
      ...(data && { body: JSON.stringify(data) }),
    };

    const response = await fetch(`${this.baseURL}${endpoint}`, config);
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    return response.json();
  }
}
```

### 3.2 React Native Performance Optimizations

#### Caching Strategy
```typescript
// React Native cache implementation
import AsyncStorage from '@react-native-async-storage/async-storage';

class AIResponseCache {
  private static CACHE_PREFIX = '@comforter_ai_cache:';
  private static DEFAULT_TTL = 60 * 60 * 1000; // 1 hour

  static async get(key: string): Promise<any | null> {
    try {
      const cached = await AsyncStorage.getItem(this.CACHE_PREFIX + key);
      if (!cached) return null;

      const data = JSON.parse(cached);
      if (Date.now() > data.expiry) {
        await this.remove(key);
        return null;
      }

      return data.value;
    } catch {
      return null;
    }
  }

  static async set(key: string, value: any, ttl = this.DEFAULT_TTL): Promise<void> {
    try {
      const data = {
        value,
        expiry: Date.now() + ttl,
      };
      await AsyncStorage.setItem(this.CACHE_PREFIX + key, JSON.stringify(data));
    } catch (error) {
      console.warn('Cache set failed:', error);
    }
  }

  static async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.CACHE_PREFIX + key);
    } catch (error) {
      console.warn('Cache remove failed:', error);
    }
  }
}
```

#### Background Processing
```typescript
// React Native background task management
import { AppState } from 'react-native';
import BackgroundJob from 'react-native-background-job';

class AIBackgroundProcessor {
  static async processInBackground(task: () => Promise<any>) {
    if (AppState.currentState === 'background') {
      return new Promise((resolve, reject) => {
        BackgroundJob.start({
          jobKey: 'aiProcessing',
          period: 1000,
          taskRun: async () => {
            try {
              const result = await task();
              resolve(result);
              BackgroundJob.stop();
            } catch (error) {
              reject(error);
              BackgroundJob.stop();
            }
          },
        });
      });
    } else {
      return task();
    }
  }
}
```

### 3.3 Real-time Communication for React Native

#### WebSocket Implementation
```typescript
// React Native WebSocket for real-time chat
class AIWebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(userId: string, token: string) {
    const wsUrl = `ws://localhost:8000/ai/chat/ws/${userId}?token=${token}`;
    
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('AI WebSocket connected');
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      // Handle incoming AI responses
      this.handleMessage(message);
    };

    this.ws.onclose = () => {
      console.log('AI WebSocket disconnected');
      this.reconnect(userId, token);
    };

    this.ws.onerror = (error) => {
      console.error('AI WebSocket error:', error);
    };
  }

  private reconnect(userId: string, token: string) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => {
        this.connect(userId, token);
      }, Math.pow(2, this.reconnectAttempts) * 1000); // Exponential backoff
    }
  }

  sendMessage(message: string) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ message }));
    }
  }

  private handleMessage(message: any) {
    // Dispatch to React Native state management
    // (Redux, Context, etc.)
  }
}
```

## Phase 4: Authentication & Authorization Integration

### 4.1 JWT Token Validation for AI Service

```python
# /AI/utils/auth.py
import jwt
from fastapi import HTTPException, status
from fastapi.security import HTTPBearer
import os

SECRET_KEY = os.getenv("JWT_SECRET_KEY")
ALGORITHM = "HS256"

async def verify_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
        return payload
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials"
        )
```

### 4.2 Rate Limiting & Quota Management

```python
# AI service rate limiting
from utils.redis import RateLimiter

async def check_rate_limit(user_id: str, endpoint: str):
    limiter = RateLimiter(f"ai:{endpoint}:{user_id}")
    
    # Different limits for different endpoints
    limits = {
        "chat": (50, 3600),  # 50 requests per hour
        "generate": (10, 3600),  # 10 generations per hour
        "search": (100, 3600),  # 100 searches per hour
    }
    
    limit, window = limits.get(endpoint, (20, 3600))
    
    if not await limiter.check_rate_limit(limit, window):
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded"
        )
```

## Phase 5: Deployment & Infrastructure

### 5.1 Docker Configuration

```dockerfile
# /AI/Dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Expose port
EXPOSE 8000

# Run the application
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
```

### 5.2 Docker Compose Integration

```yaml
# docker-compose.yml (updated)
version: '3.8'

services:
  backend:
    build: ./Backend
    ports:
      - "3000:3000"
    environment:
      - AI_SERVICE_URL=http://ai-service:8000
    depends_on:
      - ai-service
      - postgres
      - redis

  ai-service:
    build: ./AI
    ports:
      - "8000:8000"
    environment:
      - REDIS_URL=redis://redis:6379
      - POSTGRES_URL=postgresql://user:pass@postgres:5432/comforter
    depends_on:
      - redis
      - postgres
    volumes:
      - ./AI/.env:/app/.env

  postgres:
    image: postgres:15
    # ... existing config

  redis:
    image: redis:7-alpine
    # ... existing config
```

## Phase 6: Monitoring & Analytics

### 6.1 Performance Monitoring

```python
# AI service monitoring
from prometheus_client import Counter, Histogram, generate_latest
import time

# Metrics
REQUEST_COUNT = Counter('ai_requests_total', 'Total AI requests', ['endpoint', 'status'])
REQUEST_DURATION = Histogram('ai_request_duration_seconds', 'Request duration')

@app.middleware("http")
async def monitor_requests(request, call_next):
    start_time = time.time()
    
    response = await call_next(request)
    
    duration = time.time() - start_time
    REQUEST_DURATION.observe(duration)
    REQUEST_COUNT.labels(
        endpoint=request.url.path,
        status=response.status_code
    ).inc()
    
    return response

@app.get("/metrics")
async def metrics():
    return Response(generate_latest(), media_type="text/plain")
```

### 6.2 Usage Analytics

```typescript
// React Native analytics
class AIUsageAnalytics {
  static trackAIRequest(endpoint: string, duration: number, success: boolean) {
    // Send to analytics service (Firebase, Mixpanel, etc.)
    Analytics.track('ai_request', {
      endpoint,
      duration,
      success,
      timestamp: new Date().toISOString(),
    });
  }

  static trackUserInteraction(action: string, context: any) {
    Analytics.track('ai_interaction', {
      action,
      context,
      timestamp: new Date().toISOString(),
    });
  }
}
```

## Phase 7: Testing Strategy

### 7.1 API Integration Tests

```python
# /AI/tests/test_api_integration.py
import pytest
from fastapi.testclient import TestClient
from api.main import app

client = TestClient(app)

def test_scripture_search():
    response = client.post(
        "/ai/scripture/search",
        json={"query": "love", "user_id": "test_user"},
        headers={"Authorization": "Bearer test_token"}
    )
    assert response.status_code == 200
    assert "verses" in response.json()

def test_chat_conversation():
    response = client.post(
        "/ai/chat",
        json={"message": "Hello", "user_id": "test_user"},
        headers={"Authorization": "Bearer test_token"}
    )
    assert response.status_code == 200
    assert "response" in response.json()
```

### 7.2 React Native Integration Tests

```typescript
// React Native API tests
import { ComforterAPIClient } from '../src/services/api';

describe('AI API Integration', () => {
  const api = new ComforterAPIClient('http://localhost:3000');

  beforeEach(() => {
    api.setToken('test_token');
  });

  it('should search scripture successfully', async () => {
    const result = await api.searchScripture('love');
    expect(result.response.verses).toBeDefined();
    expect(Array.isArray(result.response.verses)).toBe(true);
  });

  it('should handle chat messages', async () => {
    const result = await api.sendChatMessage('Hello');
    expect(result.response.message).toBeDefined();
  });

  it('should generate devotionals', async () => {
    const result = await api.generateDevotional('faith');
    expect(result.response.content).toBeDefined();
  });
});
```

## Implementation Timeline

### Week 1-2: Core AI Service Setup
- [x] Set up FastAPI application structure
- [x] Integrate OrchestratorAgent with all specialized agents
- [ ] Implement core API endpoints
- [ ] Add authentication middleware
- [ ] Set up rate limiting

### Week 3-4: Node.js Gateway Integration
- [ ] Create AI service proxy in Node.js backend
- [ ] Add AI routes to existing Express application
- [ ] Implement error handling and logging
- [ ] Add request validation

### Week 5-6: React Native Optimization
- [ ] Implement optimized API client
- [ ] Add caching strategy
- [ ] Set up WebSocket for real-time features
- [ ] Implement background processing

### Week 7-8: Testing & Deployment
- [ ] Write comprehensive integration tests
- [ ] Set up monitoring and analytics
- [ ] Configure Docker containers
- [ ] Deploy to staging environment

### Week 9-10: Performance Optimization & Production
- [ ] Load testing and optimization
- [ ] Security audit
- [ ] Production deployment
- [ ] Documentation and training

## Success Metrics

1. **Performance**: API response times < 2s for simple requests, < 10s for complex AI generation
2. **Reliability**: 99.9% uptime for AI services
3. **Scalability**: Support 1000+ concurrent users
4. **React Native UX**: Smooth interactions with offline capability
5. **Resource Efficiency**: Optimal memory and CPU usage

## Conclusion

This plan provides a comprehensive roadmap for integrating the Comforter AI agents with the existing infrastructure while optimizing for React Native performance. The hybrid approach leverages the strengths of both Node.js (existing infrastructure) and Python (AI processing) while providing a seamless experience for mobile users.

The implementation prioritizes:
- **Maintainability**: Clear separation of concerns
- **Performance**: Optimized for mobile networks and devices
- **Scalability**: Architecture supports growth
- **User Experience**: Real-time features and offline capability
- **Security**: Proper authentication and rate limiting
