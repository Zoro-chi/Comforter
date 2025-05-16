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

## API Endpoints

The backend service provides the following API endpoints:

### User Authentication

#### Register a new user

```http
POST /api/auth/register
```

#### Verify a new user

```http
POST /api/auth/verify
```

#### Login a user

```http
POST /api/auth/login
```

### User Profile

#### Get user profile

```http
GET /api/users/:id
```

#### Update user profile

```http
PUT /api/users/:id
```

#### Get user preferences

```http
GET /api/users/:id/preferences
```

#### Update user preferences

```http
PUT /api/users/:id/preferences
```

#### Get user prayers

```http
GET /api/users/:userId/prayers
```

#### Get user study groups

```http
GET /api/users/:userId/study-groups
```

### Bible Data

#### Get all books

```http
GET /api/bible/books
```

#### Get a book by ID

```http
GET /api/bible/books/:id
```

#### Get a book by name

```http
GET /api/bible/books/name/:name
```

#### Get all chapters of a book

```http
GET /api/bible/books/:bookId/chapters
```

#### Get a chapter of a book

```http
GET /api/bible/books/:bookId/chapters/:chapterId
```

#### Get all verses of a chapter

```http
GET /api/bible/chapters/:chapterId/verses
```

#### Get a verse of a chapter

```http
GET /api/bible/chapters/:chapterId/verses/:verseId
```

#### Search for verses

```http
POST /api/bible/search
```

### Notes and Highlights

#### Get all notes for a user

```http
GET /api/users/:userId/notes
```

#### Get a specific note

```http
GET /api/notes/:id
```

#### Create a new note

```http
POST /api/notes
```

#### Update a note

```http
PUT /api/notes/:id
```

#### Delete a note

```http
DELETE /api/notes/:id
```

#### Get all highlights for a user

```http
GET /api/users/:userId/highlights
```

#### Get a specific highlight

```http
GET /api/highlights/:id
```

#### Create a new highlight

```http
POST /api/highlights
```

#### Update a highlight

```http
PUT /api/highlights/:id
```

#### Delete a highlight

```http
DELETE /api/highlights/:id
```

### Bookmarks

#### Get all bookmarks for a user

```http
GET /api/users/:userId/bookmarks
```

#### Get a specific bookmark

```http
GET /api/bookmarks/:id
```

#### Create a new bookmark

```http
POST /api/bookmarks
```

#### Update a bookmark

```http
PUT /api/bookmarks/:id
```

#### Delete a bookmark

```http
DELETE /api/bookmarks/:id
```

### Prayer Requests

#### Get a prayer request

```http
GET /api/prayers/:id
```

#### Create a prayer request

```http
POST /api/prayers
```

### Study Groups

#### Get a study group

```http
GET /api/study-groups/:id
```

#### Create a study group

```http
POST /api/study-groups
```

### Devotionals

#### Get a devotional

```http
GET /api/devotionals/:id
```

#### Get daily devotionals

```http
GET /api/devotionals/daily/:userId
```

### AI-Powered Features

#### Search for verses using AI

```http
POST /api/ai/search
```

#### Get devotionals for a user

```http
GET /api/ai/devotionals/:userId
```

#### Get explanation for a verse

```http
GET /api/ai/explanation/:verseId
```

#### Convert speech to text

```http
POST /api/ai/speech-to-text
```

#### Convert text to speech

```http
POST /api/ai/text-to-speech
```

#### Interact with the chatbot

```http
POST /api/chatbot/interact
```

#### Translate text

```http
POST /api/ai/translate
```

#### Generate a sermon

```http
POST /api/ai/generate-sermon
```

#### Generate a study guide

```http
POST /api/ai/generate-study-guide
```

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
docker compose up --build -d
```

### 4. Copy SQL Files to the postgres Container

Copy the SQL files to the postgres container:

```sh
docker cp src/data/KJV backend-postgres-1:/KJV
docker cp src/data/ASV backend-postgres-1:/ASV
docker cp src/data/BSB backend-postgres-1:/BSB
docker cp src/data/setup_database.sql backend-postgres-1:/setup_database.sql
docker cp src/data/create_books_view.sql backend-postgres-1:/create_books_view.sql
```

### 5. Run the Table Creation Script and verify the tables

Verify the tables and run the SQL script:

```sh
# Drop existing tables if they exist
docker-compose exec postgres psql -U comforter -d comforter -c 'DROP TABLE IF EXISTS "bookmarks", "notes", "highlights", "BSB_verses", "BSB_chapters", "BSB_books", "ASV_verses", "ASV_chapters", "ASV_books", "KJV_verses", "KJV_chapters", "KJV_books", "translations";'

# Check for existing tables
docker-compose exec postgres psql -U comforter -d comforter -c "\dt"

# Run SQL files in the correct sequence
docker-compose exec postgres psql -U comforter -d comforter -f /KJV/tables.sql
docker-compose exec postgres psql -U comforter -d comforter -f /KJV/books.sql
docker-compose exec postgres psql -U comforter -d comforter -f /KJV/chapters.sql
docker-compose exec postgres psql -U comforter -d comforter -f /KJV/verses.sql

# Run ASV SQL files
docker-compose exec postgres psql -U comforter -d comforter -f /ASV/tables.sql
docker-compose exec postgres psql -U comforter -d comforter -f /ASV/books.sql
docker-compose exec postgres psql -U comforter -d comforter -f /ASV/chapters.sql
docker-compose exec postgres psql -U comforter -d comforter -f /ASV/verses.sql

# Run BSB SQL files
docker-compose exec postgres psql -U comforter -d comforter -f /BSB/tables.sql
docker-compose exec postgres psql -U comforter -d comforter -f /BSB/books.sql
docker-compose exec postgres psql -U comforter -d comforter -f /BSB/chapters.sql
docker-compose exec postgres psql -U comforter -d comforter -f /BSB/verses.sql

# Run the setup_database.sql script
docker-compose exec postgres psql -U comforter -d comforter -f /setup_database.sql

# Run the create_books_view.sql script
docker-compose exec postgres psql -U comforter -d comforter -f /create_books_view.sql

# Verify tables were created
docker-compose exec postgres psql -U comforter -d comforter -c "\dt"
```
