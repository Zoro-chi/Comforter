import { Router } from "express";
import * as admin from "firebase-admin";

const router = Router();

// Test endpoint to generate a Firebase custom token
router.get("/generate-test-token", async (req, res) => {
  try {
    console.log("🔑 Generating test Firebase token...");

    const testUserId = "test-user-" + Date.now();
    const testEmail = "test@comforter-app.com";

    // Generate a custom token
    const customToken = await admin.auth().createCustomToken(testUserId, {
      email: testEmail,
      email_verified: true,
      name: "Test User",
    });

    res.json({
      success: true,
      customToken,
      testUser: {
        uid: testUserId,
        email: testEmail,
        name: "Test User",
      },
      instructions: {
        step1: "Use the customToken with signInWithCustomToken() on frontend",
        step2:
          "Then call getIdToken() to get the ID token for backend requests",
        step3: "Or use the /test-auth endpoint below",
      },
    });
  } catch (error) {
    console.error("❌ Error generating token:", error);
    res.status(500).json({
      error: "Failed to generate token",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Test endpoint to simulate ID token (for quick testing)
router.get("/simulate-id-token", async (req, res) => {
  try {
    const testUserId = "test-user-simulation";
    const testEmail = "test@comforter-app.com";

    // Create a custom token first
    const customToken = await admin.auth().createCustomToken(testUserId, {
      email: testEmail,
      email_verified: true,
      name: "Test User Simulation",
    });

    res.json({
      success: true,
      message: "Use this custom token to test your endpoints",
      customToken,
      testInstructions: {
        curl: `curl -X POST http://localhost:3000/api/auth/sync-user \\
  -H "Authorization: Bearer ${customToken}" \\
  -H "Content-Type: application/json" \\
  -d '{"displayName": "Test User"}'`,
        note: "This is a custom token, not an ID token. For real ID tokens, use the frontend.",
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      error: "Failed to generate simulation token",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Test endpoint to directly sync a test user to database (bypasses Firebase token verification)
router.post("/direct-sync-user", async (req, res) => {
  try {
    console.log("🧪 Testing direct user sync...");

    const User = require("../db/pg/models/user").default;

    const testUser = {
      firebaseUid: "test-user-direct-sync-" + Date.now(),
      email: "test-direct-" + Date.now() + "@comforter-app.com",
      name: "Test Direct Sync User",
      verified: true,
    };

    // Check if user exists
    let user = await User.findOne({
      where: { firebaseUid: testUser.firebaseUid },
      attributes: {
        exclude: [], // Include all fields, let Sequelize handle timestamp mapping
      },
    });

    if (!user) {
      // Create new user
      user = await User.create(testUser);
      console.log(`✅ Created new user: ${testUser.firebaseUid}`);
    }

    res.json({
      success: true,
      message: "User synced successfully",
      user: {
        id: user.id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        name: user.name,
        verified: user.verified,
        themePreference: user.themePreference,
        notificationsEnabled: user.notificationsEnabled,
        created_at: user.get("created_at"),
        updated_at: user.get("updated_at"),
      },
    });
  } catch (error) {
    console.error("❌ Error in direct sync:", error);
    res.status(500).json({
      error: "Failed to sync user",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
