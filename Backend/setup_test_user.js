/**
 * Setup Test User for Conversation Tests
 *
 * This script registers and verifies a test user for conversation testing
 */

const http = require("http");

const TEST_USER = {
  email: "conversationtest@example.com",
  password: "password123",
  name: "Conversation Test User",
};

const BASE_URL = "http://localhost:3000";

function makeRequest(path, method, data) {
  return new Promise((resolve, reject) => {
    const postData = data ? JSON.stringify(data) : null;

    const options = {
      hostname: "localhost",
      port: 3000,
      path: path,
      method: method,
      headers: {
        "Content-Type": "application/json",
        ...(postData && { "Content-Length": Buffer.byteLength(postData) }),
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const response = JSON.parse(data);
          resolve({ status: res.statusCode, data: response });
        } catch (error) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on("error", reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function setupTestUser() {
  console.log("🔧 Setting up test user for conversation tests...\n");

  try {
    // Step 1: Try to register the user
    console.log("📝 Registering test user...");
    const registerResponse = await makeRequest(
      "/api/auth/register",
      "POST",
      TEST_USER
    );

    if (registerResponse.status === 201) {
      console.log("✅ User registered successfully");
      console.log(
        "📧 Verification code:",
        registerResponse.data.response.data.verificationCode
      );

      // Step 2: Verify the user account
      console.log("\n🔐 Verifying user account...");
      const verificationCode =
        registerResponse.data.response.data.verificationCode;
      const verifyResponse = await makeRequest("/api/auth/verify", "POST", {
        email: TEST_USER.email,
        code: verificationCode,
      });

      if (verifyResponse.status === 200) {
        console.log("✅ User account verified successfully");
      } else {
        console.log("⚠️  Verification failed:", verifyResponse.data);
      }
    } else if (
      registerResponse.status === 500 &&
      registerResponse.data.message?.includes("already exists")
    ) {
      console.log("⚠️  User already exists, attempting to login...");
    } else {
      console.log("❌ Registration failed:", registerResponse.data);
      return;
    }

    // Step 3: Test login
    console.log("\n🔑 Testing login...");
    const loginResponse = await makeRequest("/api/auth/login", "POST", {
      email: TEST_USER.email,
      password: TEST_USER.password,
    });

    if (loginResponse.status === 200) {
      console.log("✅ Login successful");
      console.log("🎟️  Token received");
      console.log(
        "📋 Full response:",
        JSON.stringify(loginResponse.data, null, 2)
      );
      console.log("🔑 JWT Token:", loginResponse.data.response.token);
      console.log(
        "\n🚀 Test user is ready! You can now run the conversation tests."
      );
    } else {
      console.log("❌ Login failed:", loginResponse.data);
    }
  } catch (error) {
    console.error("💥 Setup failed:", error.message);
  }
}

setupTestUser();
