# 🔥 Firebase Authentication Integration Setup Guide

## Overview
This guide walks you through setting up Firebase Authentication integrated with your PostgreSQL backend for the Comforter app.

## ✅ What's Already Done

### Backend
- ✅ Firebase Admin SDK installed (`firebase-admin`)
- ✅ Firebase service (`/src/service/firebaseService.ts`) 
- ✅ Auth routes (`/src/routes/auth.ts`) with endpoints:
  - `POST /api/auth/sync-user` - Sync Firebase user with PostgreSQL
  - `GET /api/auth/profile` - Get user profile
  - `PUT /api/auth/preferences` - Update user preferences  
  - `DELETE /api/auth/account` - Delete user account
- ✅ User model with Firebase UID (`/src/db/pg/models/user.ts`)
- ✅ Database migration (`/migrations/001_create_users_table.sql`)

### Frontend
- ✅ Firebase SDK installed (`firebase`, `@react-native-async-storage/async-storage`)
- ✅ Firebase config (`/config/firebase.ts`)
- ✅ AuthContext with Firebase integration (`/contexts/AuthContext.tsx`)
- ✅ UserService for backend API calls (`/services/userService.ts`)
- ✅ Enhanced AuthScreen with error handling
- ✅ Environment configuration examples

## 🚀 Setup Steps

### 1. Set Up Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project or select existing one
3. Enable Authentication > Sign-in method > Email/Password
4. Generate service account key:
   - Go to Project Settings > Service accounts
   - Click "Generate new private key"
   - Save the JSON file as `comforter-firebase-config.json` in Backend folder

### 2. Configure Backend Environment
Create `/Backend/.env` file:
```bash
# Copy from .env.example and fill in your values
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY_ID=your-private-key-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project-id.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=your-client-id

# Your existing database URL
DATABASE_URL=postgresql://username:password@host:port/database
```

### 3. Configure Frontend Environment  
Create `/Frontend/Comforter-Frontend/.env` file:
```bash
# Copy from .env.example and fill in your values
EXPO_PUBLIC_FIREBASE_API_KEY=your-api-key-here
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com  
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-app-id

# Backend URL
EXPO_PUBLIC_BACKEND_URL=http://localhost:3000
```

### 4. Run Database Migration
Execute the SQL migration in your PostgreSQL database:
```sql
-- From /Backend/migrations/001_create_users_table.sql
-- This creates the users table with all required fields
```

### 5. Start Backend Server
```bash
cd Backend
yarn install
yarn dev
```

### 6. Start Frontend App
```bash
cd Frontend/Comforter-Frontend  
yarn start
```

## 🔗 How the Integration Works

### Authentication Flow
1. **User signs up/in** → Firebase Authentication
2. **Firebase returns ID token** → Stored in frontend
3. **Frontend calls `/api/auth/sync-user`** → Backend verifies token & creates/updates user in PostgreSQL
4. **Backend returns user profile** → Frontend stores for app usage

### API Authentication
- All backend API calls use `Authorization: Bearer <firebase-id-token>` header
- Backend middleware (`verifyFirebaseToken`) validates tokens
- User data synced between Firebase (auth) and PostgreSQL (app data)

## 📱 Usage in Components

### Using AuthContext
```tsx
import { useAuth } from '../contexts/AuthContext';

const MyComponent = () => {
  const { user, firebaseUser, isLoading, signIn, signOut } = useAuth();
  
  if (isLoading) return <LoadingScreen />;
  if (!user) return <AuthScreen />;
  
  return <MainApp user={user} />;
};
```

### Making Authenticated API Calls
```tsx
import { userService } from '../services/userService';

const updateTheme = async (theme: string) => {
  try {
    await userService.updateUserPreferences({ themePreference: theme });
  } catch (error) {
    console.error('Failed to update theme:', error);
  }
};
```

## 🛠 Testing the Integration

### Test Backend
```bash
# Test sync endpoint
curl -X POST http://localhost:3000/api/auth/sync-user \
  -H "Authorization: Bearer YOUR_FIREBASE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"displayName": "Test User"}'
```

### Test Frontend
1. Open app in Expo Go
2. Try signing up with new email
3. Check if user appears in PostgreSQL database
4. Try signing in with same credentials
5. Verify user profile loads correctly

## 🚀 Deployment Considerations

### Backend (Railway)
- Set all environment variables in Railway dashboard
- Upload `comforter-firebase-config.json` as a secret file
- Ensure PostgreSQL database is properly connected

### Frontend (Expo)
- All Firebase config goes in `.env` (auto-loaded by Expo)
- Update `EXPO_PUBLIC_BACKEND_URL` to production URL
- Test thoroughly before building for production

## 🔧 Troubleshooting

### Common Issues
1. **"Invalid token" errors** → Check Firebase config & ensure service account has proper permissions
2. **CORS errors** → Add frontend domain to backend CORS config
3. **Database connection issues** → Verify DATABASE_URL and run migrations
4. **Firebase SDK errors** → Ensure all required packages are installed

### Debug Tips
- Check browser/React Native debugger console for detailed error messages
- Use Firebase Console > Authentication to see registered users
- Check PostgreSQL database to verify user sync is working
- Test backend endpoints directly with Postman/curl

## 📝 Next Steps
- [ ] Test complete auth flow end-to-end
- [ ] Add password reset functionality
- [ ] Implement email verification
- [ ] Add social login (Google, Apple)
- [ ] Set up push notifications
- [ ] Add user profile avatar uploads

---

**🎉 Your Firebase + PostgreSQL authentication integration is now complete!**
