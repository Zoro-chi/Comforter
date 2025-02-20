# Backend-Service
This is the backend service for the Comforter app, which provides AI-driven features and data processing capabilities. The backend is responsible for handling user requests, processing AI models, and managing data storage.

## Responsibilities
The backend service is responsible for the following tasks:
- **User Authentication & Authorization** – Securely manage user accounts and access control.
- **Data Management & Storage** – Store user preferences, reading habits, and AI-generated content.
- **API Gateway & Service Orchestration** – Route requests to appropriate microservices and manage communication.
- **Business Logic** - Implement core features such as AI-driven search, personalized devotionals, and scripture explanations.
- **AI Model Integration** – Integrate NLP models, recommendation systems, and voice processing capabilities.

## Tech Stack
The backend service uses the following technologies:
- **Framework**: Typescript, Node.js with Express.js
- **Database**: MongoDB for unstructured data storage, Redis for caching, SQL for structured data
- **Authentication**: JWT or OAuth2
- **API Documentation**: Postman
- **Testing**: Jest 
- **CI/CD**: GitHub Actions
- **Monitoring & Logging**: AWS CloudWatch
- **Containerization**: Docker and Kubernetes
- **Message Broker**: Apache Kafka

## Endpoints
The backend service exposes the following endpoints:

### User Authentication
- POST `/api/auth/register`
- POST `/api/auth/login`

### User Profile
- GET `/api/users/:id`
- PUT `/api/users/:id`

### Scripture Data
- GET `/api/scriptures/:id`
- GET `/api/scriptures/search?q=query`

### Prayer Requests
- GET `/api/prayers/:id`
- POST `/api/prayers`

### Study Groups
- GET `/api/study-groups/:id`
- POST `/api/study-groups`

### Devotionals
- GET `/api/devotionals/:id`