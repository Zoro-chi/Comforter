# Frontend-Service
This is the frontend service for the Comforter app, which provides the user interface and user experience for interacting with the app's features. 
The frontend is responsible for displaying data, handling user interactions, and communicating with the backend service.

## Responsibilities
The frontend service is responsible for the following tasks:
- **User Interface** – Implement the user interface for all features.
- **User Experience** – Ensure a smooth and responsive user experience.
- **Communication** – Interact with backend and AI services via APIs.
- **State Management** – Manage the application state and user data.

## Tech Stack
The frontend service uses the following technologies:
- **Framework**: Nextjs
- **State Management**: Redux 
- **Styling**: Tailwind CSS 
- **API Requests**: Axios
- **Build Tools**: Yarn 
- **Testing**: Jest, React Testing Library
- **CI/CD**: GitHub Actions
- **Containerization**: Docker

## Pages and Components
The frontend service includes the following pages and components:

### Pages
- **Home Page** – Display daily verse, devotionals, and quick access to features.
- **Search & Q&A Page** – Provide a search bar and Q&A interface for scripture queries.
- **Devotionals Page** – Show personalized devotionals and reflections.
- **Verse Explanation Page** – Display verse explanations and commentaries.
- **Prayer Assistant Page** – Interface for structuring and submitting prayers.
- **Study Groups Page** – Interface for joining and participating in Bible study groups.

### Components
- **Header** – Navigation bar with links to different pages.
- **Footer** – Footer with app information and links.
- **VerseCard** – Component to display a Bible verse.
- **DevotionalCard** – Component to display a devotional.
- **SearchBar** – Component for searching scriptures.
- **PrayerForm** – Form for submitting prayers.
- **StudyGroupCard** – Component to display study group information.

## API Endpoints
The frontend service communicates with the backend service using the following API endpoints:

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