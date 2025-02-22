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

## Getting Started

### 1. Clone the Repository

```sh
git clone https://github.com/yourusername/comforter.git
cd comforter/Backend
```

### 2. Create a .env File
Create a .env file in the Backend directory with the following content:

```sh
SQL_URI=postgres://comforter:comforter_password@postgres:5432/comforter
MONGODB_URI=mongodb://mongo:27017/comforter
``` 

### 3. Build and Start the Containers
Use Docker Compose to build and start the containers:

```sh
docker-compose up --build -d
```

### 4. Copy SQL Files to the postgres Container
Copy the SQL files to the postgres container:

```sh
docker cp src/db/pg/bibleSchema.sql backend-postgres-1:/bibleSchema.sql 
docker cp src/data/KJV.sql backend-postgres-1:/KJV.sql
```

### 5. Run the Table Creation Script and verify the tables
Run the table creation script inside the postgres container:

```sh
docker-compose exec postgres psql -U comforter -d comforter -c 'DROP TABLE IF EXISTS "KJV_books", "books", "chapters", "translations", " KJV_verses";'
docker-compose exec postgres psql -U comforter -d comforter -c "\dt"
docker-compose exec postgres psql -U comforter -d comforter -f /bibleSchema.sql
docker-compose exec postgres psql -U comforter -d comforter -c "\dt"
```

### 6. Run the Data Seeding Script
Run the data seeding script inside the postgres container:

```sh
docker-compose exec postgres psql -U comforter -d comforter -f /KJV.sql
```

