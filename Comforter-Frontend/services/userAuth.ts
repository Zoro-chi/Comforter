import { getAuth } from "firebase/auth";

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

// Get Firebase ID token after login
const auth = getAuth();
const user = auth.currentUser;
const idToken = user ? await user.getIdToken() : null;

// Example API call to backend
const response = await fetch(`${BACKEND_URL}/api/auth/sync-user`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${idToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ displayName: user ? user.displayName : null }),
});
const backendUser = await response.json();
