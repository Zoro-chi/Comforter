# Frontend-Backend Integration Documentation

## Overview

This document outlines the complete integration between the Comforter React Native frontend and the Node.js backend, including authentication, services, and API usage.

## ✅ Completed Integration Features

### 1. Authentication Integration

#### **authApiService.ts** - Core Authentication Service

- **syncUserWithBackend()** - Syncs Firebase user with PostgreSQL database
- **getUserProfile()** - Fetches user profile from backend
- **updateUserPreferences()** - Updates user preferences in backend
- **saveOnboardingData()** - Saves onboarding preferences
- **deleteAccount()** - Deletes user account from backend
- **refreshUserData()** - Refreshes user data and updates local storage
- **isAuthenticated()** - Checks authentication status

#### **AuthContext.tsx** - React Context Integration

- Automatically syncs Firebase auth state with backend
- Stores user data and ID tokens in AsyncStorage
- Handles authentication state changes
- Provides authentication methods to the app

### 2. User Management Integration

#### **userService.ts** - User Management Service

- Wrapper around authApiService for user operations
- Handles token management and refresh
- Provides user profile and preferences management

### 3. Bookmark Management Integration

#### **bookmarkService.ts** - Bookmark CRUD Operations

- **getUserBookmarks()** - Get all user bookmarks
- **getBookmarkById()** - Get specific bookmark
- **createBookmark()** - Create new bookmark
- **updateBookmark()** - Update existing bookmark
- **deleteBookmark()** - Delete bookmark
- **searchBookmarks()** - Search bookmarks by query
- **getBookmarksByCategory()** - Filter by category
- **bookmarkVerse()** - Quick bookmark Bible verse
- **bookmarkDevotional()** - Quick bookmark devotional
- **bookmarkPrayer()** - Quick bookmark prayer

### 4. AI Services Integration

#### **aiService.ts** - Complete AI Feature Integration

- **searchScripture()** - AI-powered Bible verse search
- **sendChatMessage()** - Chat with AI assistant
- **generateDevotional()** - Generate personalized devotionals
- **generatePrayer()** - Generate custom prayers
- **generateCommentary()** - Generate verse commentary
- **generateStudyGuide()** - Create study guides
- **orchestrate()** - Multi-agent AI orchestration
- **checkHealth()** - AI service health check
- **createChatWebSocket()** - Real-time chat WebSocket
- **sendWebSocketMessage()** - Send WebSocket messages

## Integration Flow

### Authentication Flow

```typescript
1. User signs in with Firebase (email/password, Google, etc.)
2. Firebase provides ID token
3. AuthContext automatically calls syncUserWithBackend()
4. Backend verifies token and creates/updates user in PostgreSQL
5. User data stored in AsyncStorage with token
6. All subsequent API calls use stored token
```

### API Request Flow

```typescript
1. Service method called (e.g., bookmarkService.createBookmark())
2. getAuthHeaders() retrieves token from AsyncStorage
3. If no token, gets fresh token from Firebase Auth
4. Makes authenticated request to backend
5. Backend verifies token with Firebase Admin SDK
6. Returns response data
```

### Error Handling

```typescript
- Token expiration: Automatically refreshes from Firebase
- Network errors: Throws descriptive error messages
- Authentication errors: Clears local data and redirects to login
- Backend errors: Passes through error details to UI
```

## Backend Routes Integration

### Auth Routes (`/api/auth/*`)

- `POST /api/auth/sync-user` - Sync Firebase user with backend
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/preferences` - Update user preferences
- `DELETE /api/auth/account` - Delete user account

### Bookmark Routes (`/api/bookmarks/*`, `/api/users/:userId/bookmarks`)

- `GET /api/users/:userId/bookmarks` - Get user bookmarks
- `GET /api/bookmarks/:id` - Get specific bookmark
- `POST /api/bookmarks` - Create bookmark
- `PUT /api/bookmarks/:id` - Update bookmark
- `DELETE /api/bookmarks/:id` - Delete bookmark

### AI Routes (`/api/ai/*`)

- `POST /api/ai/scripture/search` - Scripture search
- `POST /api/ai/chat` - Chat messages
- `POST /api/ai/devotionals/generate` - Generate devotionals
- `POST /api/ai/prayers/generate` - Generate prayers
- `POST /api/ai/commentary/generate` - Generate commentary
- `POST /api/ai/study-guides/generate` - Generate study guides
- `POST /api/ai/orchestrate` - Multi-agent orchestration
- `GET /api/ai/health` - Health check
- `WS /ws/chat` - WebSocket chat

## Usage Examples

### Authentication

```typescript
import { useAuth } from "@/contexts/AuthContext";

const { user, signIn, signOut } = useAuth();

// Sign in
await signIn("user@example.com", "password");

// User is automatically synced with backend
// Access user data
console.log(user.preferences);
```

### Bookmarks

```typescript
import { bookmarkService } from "@/services";

// Create bookmark
const bookmark = await bookmarkService.bookmarkVerse(
  "John 3:16",
  "For God so loved the world...",
  "My favorite verse"
);

// Get all bookmarks
const bookmarks = await bookmarkService.getUserBookmarks();

// Update bookmark
await bookmarkService.updateBookmark(bookmark.id, {
  description: "Updated note",
});
```

### AI Features

```typescript
import { aiService } from "@/services";

// Search scripture
const verses = await aiService.searchScripture({
  query: "love your neighbor",
  limit: 5,
});

// Generate devotional
const devotional = await aiService.generateDevotional({
  topic: "faith in difficult times",
  verses: ["Romans 8:28"],
});

// Chat with AI
const response = await aiService.sendChatMessage({
  message: "How can I grow spiritually?",
  conversationId: "conv-123",
});
```

### WebSocket Chat

```typescript
import { aiService } from "@/services";

// Create WebSocket connection
const ws = aiService.createChatWebSocket(
  (message) => console.log("Received:", message),
  (error) => console.error("WebSocket error:", error),
  (event) => console.log("WebSocket closed:", event)
);

// Send message
aiService.sendWebSocketMessage(ws, "Hello AI!", "conv-123");
```

## Token Management

### Storage

- User data with ID token stored in AsyncStorage
- Token automatically refreshed when expired
- Secure token handling with Firebase Auth

### Refresh Strategy

```typescript
1. Check stored token in AsyncStorage
2. If expired or missing, get fresh token from Firebase
3. Update AsyncStorage with new token
4. Use fresh token for API calls
```

## Error Handling Best Practices

### Service Layer

```typescript
try {
  const result = await bookmarkService.createBookmark(data);
  // Handle success
} catch (error) {
  if (error.message.includes("authentication")) {
    // Handle auth error
  } else if (error.message.includes("not found")) {
    // Handle not found error
  } else {
    // Handle general error
  }
}
```

### UI Layer

```typescript
// Show user-friendly messages
// Retry failed requests
// Graceful degradation for offline scenarios
```

## Security Considerations

### Token Security

- ID tokens stored securely in AsyncStorage
- Tokens automatically expire and refresh
- No sensitive data in tokens beyond user identification

### API Security

- All requests require valid Firebase ID token
- Backend verifies tokens with Firebase Admin SDK
- User isolation enforced at database level

## Future Enhancements

### Caching Strategy

- Implement offline caching for bookmarks
- Cache AI responses for repeated queries
- Sync data when connection restored

### Performance Optimization

- Pagination for large bookmark lists
- Debounced search queries
- Optimistic UI updates

### Additional Features

- Push notifications for new devotionals
- Offline mode for bookmarks
- Background sync capabilities

## Testing

### Unit Tests

- Test each service method independently
- Mock Firebase Auth and AsyncStorage
- Test error handling scenarios

### Integration Tests

- Test full authentication flow
- Test API integration with mock backend
- Test WebSocket connection handling

## Deployment Considerations

### Environment Variables

```typescript
EXPO_PUBLIC_BACKEND_URL=https://your-backend.com
EXPO_PUBLIC_AI_SERVICE_URL=https://your-ai-service.com
```

### Build Configuration

- Configure Firebase credentials
- Set up proper error tracking
- Enable performance monitoring

---

## Summary

The frontend is now fully integrated with the backend, providing:

✅ **Complete Authentication Flow** - Firebase + Backend sync
✅ **User Management** - Profile and preferences
✅ **Bookmark Management** - Full CRUD operations
✅ **AI Integration** - All AI features accessible
✅ **Real-time Chat** - WebSocket integration
✅ **Error Handling** - Comprehensive error management
✅ **Token Management** - Secure and automatic
✅ **Type Safety** - Full TypeScript support

All services are ready for UI implementation and provide a solid foundation for the complete Comforter app experience.
