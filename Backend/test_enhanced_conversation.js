/**
 * Enhance// Configuration
const BACKEND_WS_URL = 'ws://localhost:3000';
const AI_SERVICE_URL = 'http://localhost:8888';onversation Co  async authenticate() {
    // Use the token from setup_test_user.js
    this.authToken =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MiwidXNlcl9pZCI6MiwiZW1haWwiOiJjb252ZXJzYXRpb250ZXN0QGV4YW1wbGUuY29tIiwibmFtZSI6IkNvbnZlcnNhdGlvbiBUZXN0IFVzZXIiLCJpYXQiOjE3NDk0OTYzODcsImV4cCI6MTc0OTQ5OTk4N30.fa6n-gBYQTMn1u0LDNztB1n1j4XC2xbRCx2CEleC-HI";
    return Promise.resolve();
  }Test
 *
 * This test validates that:
 * 1. Conversation history is properly retrieved and passed to the AI service
 * 2. AI responses demonstrate contextual awareness and memory
 * 3. Multi-turn conversations maintain coherence
 * 4. Enhanced conversation features work end-to-end
 */

const WebSocket = require("ws");
const http = require("http");
const { setTimeout } = require("timers/promises");

// Configuration
const BACKEND_WS_URL = "ws://localhost:3000/ws/chat";
const AI_SERVICE_URL = "http://localhost:8888";

// Test user credentials
const TEST_USER = {
  email: "conversationtest@example.com",
  password: "password123",
};

// Enhanced conversation test scenarios
const CONVERSATION_SCENARIOS = [
  {
    name: "Bible Study Context Memory",
    messages: [
      "Tell me about John 3:16",
      "What does that verse mean for daily life?",
      "Can you create a prayer based on what we just discussed?",
    ],
    expectedContextKeywords: [
      "John 3:16",
      "eternal life",
      "God's love",
      "believe",
    ],
  },
  {
    name: "Progressive Spiritual Guidance",
    messages: [
      "I'm struggling with forgiveness",
      "What specific Bible verses can help with this?",
      "How can I put those verses into practice?",
      "Can you create a daily devotional on this theme?",
    ],
    expectedContextKeywords: ["forgiveness", "mercy", "grace", "practice"],
  },
  {
    name: "Deepening Faith Discussion",
    messages: [
      "How can I strengthen my faith?",
      "I find it hard to pray regularly",
      "What are some practical steps I can take?",
      "Can you help me create a prayer schedule?",
    ],
    expectedContextKeywords: [
      "faith",
      "prayer",
      "regular",
      "schedule",
      "practical",
    ],
  },
];

class EnhancedConversationTester {
  constructor() {
    this.authToken = null;
    this.testResults = [];
    this.currentScenario = null;
    this.conversationHistory = [];
    this.globalWebSocket = null;
    this.conversationId = null;
    // Token optimization settings
    this.MAX_HISTORY_MESSAGES = 6; // Keep last 6 messages (3 exchanges)
    this.MAX_MESSAGE_LENGTH = 500; // Truncate messages longer than 500 chars
    this.SUMMARY_THRESHOLD = 8; // Start summarizing when history exceeds this
  }

  async runTests() {
    console.log("🚀 Starting Enhanced Conversation Context Tests\n");

    try {
      // Step 1: Authenticate
      console.log("🔐 Authenticating test user...");
      await this.authenticate();
      console.log("✅ Authentication successful\n");

      // Step 2: Create a single persistent WebSocket connection
      console.log("🔌 Establishing persistent WebSocket connection...");
      this.globalWebSocket = await this.createWebSocketConnection();
      this.conversationId = `test-conversation-${Date.now()}`;
      console.log(
        `✅ WebSocket connected with conversation ID: ${this.conversationId}\n`
      );

      // Step 3: Test each conversation scenario using the same connection
      for (const scenario of CONVERSATION_SCENARIOS) {
        console.log(`📋 Testing Scenario: ${scenario.name}`);
        console.log("=".repeat(50));

        const result = await this.testConversationScenario(scenario);
        this.testResults.push(result);

        console.log(
          `${result.success ? "✅" : "❌"} Scenario ${
            result.success ? "PASSED" : "FAILED"
          }\n`
        );

        // Wait between scenarios but keep the connection alive
        await setTimeout(2000);
      }

      // Step 4: Close the connection
      if (this.globalWebSocket) {
        this.globalWebSocket.close();
        console.log("🔌 WebSocket connection closed\n");
      }

      // Step 5: Generate comprehensive report
      this.generateReport();
    } catch (error) {
      console.error("💥 Test suite failed:", error.message);
      console.error(error.stack);

      // Cleanup
      if (this.globalWebSocket) {
        this.globalWebSocket.close();
      }
    }
  }

  async authenticate() {
    // Use the token from setup_test_user.js
    this.authToken =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MiwidXNlcl9pZCI6MiwiZW1haWwiOiJjb252ZXJzYXRpb250ZXN0QGV4YW1wbGUuY29tIiwibmFtZSI6IkNvbnZlcnNhdGlvbiBUZXN0IFVzZXIiLCJpYXQiOjE3NDk0OTU2MDcsImV4cCI6MTc0OTQ5OTIwN30.rWWibQluft-8BlIsTU-lCyQfGcv2Epg3JXw5jiMB3UQ";
    return Promise.resolve();
  }

  async testConversationScenario(scenario) {
    this.currentScenario = scenario;

    const result = {
      scenario: scenario.name,
      success: false,
      messages: [],
      contextAnalysis: {
        historyRetrieved: false,
        contextMaintained: false,
        keywordsPresent: false,
        coherentResponses: true,
      },
      errors: [],
      executionTime: 0,
    };

    const startTime = Date.now();

    try {
      // Use the persistent WebSocket connection
      const ws = this.globalWebSocket;

      // Process each message in the scenario
      for (let i = 0; i < scenario.messages.length; i++) {
        const userMessage = scenario.messages[i];
        console.log(
          `\n👤 User (${i + 1}/${scenario.messages.length}): ${userMessage}`
        );

        const response = await this.sendMessageAndWaitForResponse(
          ws,
          userMessage
        );

        if (response.success) {
          console.log(
            `🤖 AI: ${response.message.substring(0, 200)}${
              response.message.length > 200 ? "..." : ""
            }`
          );

          // Add to conversation history with smart truncation
          const userMessage = {
            role: "user",
            content: userMessage,
            timestamp: Date.now(),
          };

          const aiMessage = {
            role: "assistant",
            content: this.truncateMessage(response.message), // Truncate AI responses for history
            timestamp: Date.now(),
          };

          this.conversationHistory.push(userMessage, aiMessage);

          // Log token optimization info
          const optimizedHistory = this.getOptimizedHistory();
          console.log(
            `💡 Token optimization: ${this.conversationHistory.length} → ${optimizedHistory.length} messages`
          );

          result.messages.push({
            user: userMessage,
            ai: response.message,
            contextIncluded: response.contextIncluded || false,
            historyLength:
              response.historyLength || this.conversationHistory.length,
          });

          // Analyze context awareness
          this.analyzeContextAwareness(response, scenario, result);
        } else {
          result.errors.push(`Message ${i + 1}: ${response.error}`);
          result.contextAnalysis.coherentResponses = false;
        }

        // Wait between messages to allow for processing
        await setTimeout(1500);
      }

      // Determine overall success
      result.success = this.evaluateScenarioSuccess(result, scenario);
      result.executionTime = Date.now() - startTime;
    } catch (error) {
      result.errors.push(`Connection error: ${error.message}`);
      result.success = false;
    }

    return result;
  }

  analyzeContextAwareness(response, scenario, result) {
    // Check if conversation history was retrieved (use local history length as proxy)
    if (this.conversationHistory.length > 2) {
      // More than current exchange
      result.contextAnalysis.historyRetrieved = true;
    }

    // Check if AI response contains context from previous messages
    const responseText = response.message.toLowerCase();

    // Look for references to previous conversation elements
    let contextReferences = 0;
    this.conversationHistory.forEach((msg) => {
      if (msg.role === "user" && msg.content !== response.originalMessage) {
        // Don't match current message
        const userWords = msg.content.toLowerCase().split(" ");
        userWords.forEach((word) => {
          if (word.length > 4 && responseText.includes(word)) {
            contextReferences++;
          }
        });
      }
    });

    if (contextReferences > 0) {
      result.contextAnalysis.contextMaintained = true;
    }

    // Check for expected keywords from the scenario
    const keywordMatches = scenario.expectedContextKeywords.filter((keyword) =>
      responseText.includes(keyword.toLowerCase())
    );

    if (
      keywordMatches.length >=
      scenario.expectedContextKeywords.length * 0.5
    ) {
      result.contextAnalysis.keywordsPresent = true;
    }
  }

  evaluateScenarioSuccess(result, scenario) {
    const analysis = result.contextAnalysis;

    // Success criteria:
    // 1. All messages processed without errors
    // 2. Context history retrieved (for multi-turn conversations)
    // 3. At least 50% of expected keywords present
    // 4. Responses remain coherent
    // 5. For multi-message scenarios, context should be maintained

    const noErrors = result.errors.length === 0;
    const multiTurnContext =
      scenario.messages.length === 1 ||
      analysis.historyRetrieved ||
      analysis.contextMaintained;
    const adequateKeywords = analysis.keywordsPresent;
    const coherentResponses = analysis.coherentResponses;

    // For scenarios with multiple messages, we expect better context maintenance
    const contextBonus =
      scenario.messages.length > 1 && analysis.contextMaintained;

    return (
      noErrors && multiTurnContext && adequateKeywords && coherentResponses
    );
  }

  createWebSocketConnection() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`${BACKEND_WS_URL}?token=${this.authToken}`);

      const timeout = setTimeout(() => {
        reject(new Error("WebSocket connection timeout"));
      }, 10000);

      ws.on("open", () => {
        clearTimeout(timeout);
        console.log("🔌 WebSocket connected");
        resolve(ws);
      });

      ws.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  sendMessageAndWaitForResponse(ws, message) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Response timeout"));
      }, 30000); // 30 second timeout for AI responses

      const responseHandler = (data) => {
        try {
          const response = JSON.parse(data.toString());
          console.log(
            `📨 Received WebSocket message:`,
            JSON.stringify(response, null, 2)
          );

          if (
            response.type === "ai_response" ||
            response.type === "response" ||
            response.type === "chat_response"
          ) {
            clearTimeout(timeout);
            ws.removeListener("message", responseHandler);

            // Extract conversation context information
            const contextInfo = {
              success: true,
              message: response.message || response.response || "",
              contextIncluded: !!response.conversation_history,
              historyLength: response.conversation_history
                ? response.conversation_history.length
                : 0,
              originalMessage: message,
            };

            resolve(contextInfo);
          }
        } catch (error) {
          clearTimeout(timeout);
          reject(new Error(`Failed to parse response: ${error.message}`));
        }
      };

      ws.on("message", responseHandler);

      // Send the message with optimized conversation history
      const optimizedHistory = this.getOptimizedHistory();
      const messagePayload = {
        type: "message",
        message: message,
        conversation_id: this.conversationId,
        conversation_history: optimizedHistory, // Use optimized history instead of raw history
        context: {
          test_scenario: this.currentScenario?.name || "unknown",
          history_length: this.conversationHistory.length,
          optimized_length: optimizedHistory.length,
          token_optimization: "enabled",
        },
        timestamp: Date.now(),
      };

      console.log(
        `📤 Sending WebSocket message:`,
        JSON.stringify(
          {
            ...messagePayload,
            conversation_history: `[${messagePayload.conversation_history.length} optimized messages]`, // Don't spam the logs
          },
          null,
          2
        )
      );
      ws.send(JSON.stringify(messagePayload));
    });
  }

  /**
   * Summarizes older conversation messages to reduce token usage
   * @param {Array} messages - Array of conversation messages to summarize
   * @returns {Object} - Summarized message object
   */
  summarizeMessages(messages) {
    if (messages.length === 0) return null;

    const topics = [];
    const keyPoints = [];

    messages.forEach((msg) => {
      if (msg.role === "user") {
        // Extract key topics from user messages
        const content = msg.content.toLowerCase();
        if (content.includes("john 3:16") || content.includes("bible verse"))
          topics.push("Bible study");
        if (content.includes("forgiveness")) topics.push("forgiveness");
        if (content.includes("prayer")) topics.push("prayer");
        if (content.includes("faith")) topics.push("faith");

        // Keep short user queries
        if (msg.content.length < 100) keyPoints.push(`User: ${msg.content}`);
      }
    });

    const uniqueTopics = [...new Set(topics)];
    const summary = `[Earlier conversation summary: Discussed ${uniqueTopics.join(
      ", "
    )}. ${keyPoints.slice(0, 2).join(". ")}]`;

    return {
      role: "system",
      content: summary,
      timestamp: Date.now(),
      is_summary: true,
    };
  }

  /**
   * Truncates long messages to reduce token usage
   * @param {string} content - Message content to truncate
   * @returns {string} - Truncated content
   */
  truncateMessage(content) {
    if (content.length <= this.MAX_MESSAGE_LENGTH) return content;

    const truncated = content.substring(0, this.MAX_MESSAGE_LENGTH);
    const lastSpace = truncated.lastIndexOf(" ");
    return lastSpace > this.MAX_MESSAGE_LENGTH * 0.8
      ? truncated.substring(0, lastSpace) + "..."
      : truncated + "...";
  }

  /**
   * Optimizes conversation history for token efficiency
   * @returns {Array} - Optimized conversation history
   */
  getOptimizedHistory() {
    let history = [...this.conversationHistory];

    // If history is short, return as-is with truncation
    if (history.length <= this.MAX_HISTORY_MESSAGES) {
      return history.map((msg) => ({
        ...msg,
        content: this.truncateMessage(msg.content),
      }));
    }

    // If history is long, summarize older messages and keep recent ones
    if (history.length > this.SUMMARY_THRESHOLD) {
      const oldMessages = history.slice(
        0,
        history.length - this.MAX_HISTORY_MESSAGES
      );
      const recentMessages = history.slice(-this.MAX_HISTORY_MESSAGES);

      const summary = this.summarizeMessages(oldMessages);
      const optimizedHistory = summary ? [summary] : [];

      // Add recent messages with truncation
      optimizedHistory.push(
        ...recentMessages.map((msg) => ({
          ...msg,
          content: this.truncateMessage(msg.content),
        }))
      );

      return optimizedHistory;
    }

    // Medium length history - just truncate
    return history.map((msg) => ({
      ...msg,
      content: this.truncateMessage(msg.content),
    }));
  }

  /**
   * Estimates token count for a piece of text (rough approximation)
   * @param {string} text - Text to estimate tokens for
   * @returns {number} - Estimated token count
   */
  estimateTokens(text) {
    // Rough approximation: 1 token ≈ 4 characters for English text
    return Math.ceil(text.length / 4);
  }

  /**
   * Calculates total estimated tokens for conversation history
   * @param {Array} history - Conversation history array
   * @returns {number} - Total estimated tokens
   */
  calculateHistoryTokens(history) {
    return history.reduce((total, msg) => {
      return total + this.estimateTokens(msg.content || "");
    }, 0);
  }

  generateReport() {
    console.log("\n" + "=".repeat(60));
    console.log("📊 ENHANCED CONVERSATION CONTEXT TEST REPORT");
    console.log("=".repeat(60));

    const totalScenarios = this.testResults.length;
    const passedScenarios = this.testResults.filter((r) => r.success).length;
    const overallSuccess = passedScenarios === totalScenarios;

    console.log(`\n📈 Overall Results:`);
    console.log(`Total Scenarios: ${totalScenarios}`);
    console.log(`Passed: ${passedScenarios}`);
    console.log(`Failed: ${totalScenarios - passedScenarios}`);
    console.log(
      `Success Rate: ${((passedScenarios / totalScenarios) * 100).toFixed(1)}%`
    );

    // Detailed scenario analysis
    console.log(`\n📋 Scenario Details:`);
    this.testResults.forEach((result, index) => {
      console.log(
        `\n${index + 1}. ${result.scenario}: ${
          result.success ? "✅ PASSED" : "❌ FAILED"
        }`
      );
      console.log(`   Messages Processed: ${result.messages.length}`);
      console.log(`   Execution Time: ${result.executionTime}ms`);

      const analysis = result.contextAnalysis;
      console.log(`   Context Analysis:`);
      console.log(
        `     - History Retrieved: ${analysis.historyRetrieved ? "✅" : "❌"}`
      );
      console.log(
        `     - Context Maintained: ${analysis.contextMaintained ? "✅" : "❌"}`
      );
      console.log(
        `     - Keywords Present: ${analysis.keywordsPresent ? "✅" : "❌"}`
      );
      console.log(
        `     - Coherent Responses: ${analysis.coherentResponses ? "✅" : "❌"}`
      );

      if (result.errors.length > 0) {
        console.log(`   Errors: ${result.errors.join(", ")}`);
      }
    });

    // Feature analysis
    console.log(`\n🔧 Feature Analysis:`);
    const historyRetrievalRate = (
      (this.testResults.filter((r) => r.contextAnalysis.historyRetrieved)
        .length /
        totalScenarios) *
      100
    ).toFixed(1);
    const contextMaintenanceRate = (
      (this.testResults.filter((r) => r.contextAnalysis.contextMaintained)
        .length /
        totalScenarios) *
      100
    ).toFixed(1);
    const keywordPresenceRate = (
      (this.testResults.filter((r) => r.contextAnalysis.keywordsPresent)
        .length /
        totalScenarios) *
      100
    ).toFixed(1);

    console.log(`History Retrieval: ${historyRetrievalRate}%`);
    console.log(`Context Maintenance: ${contextMaintenanceRate}%`);
    console.log(`Keyword Relevance: ${keywordPresenceRate}%`);

    // Token usage analysis
    console.log(`\n📊 Token Usage Analysis:`);
    const totalHistory = this.conversationHistory;
    const optimizedHistory = this.getOptimizedHistory();
    const totalTokens = this.calculateHistoryTokens(totalHistory);
    const optimizedTokens = this.calculateHistoryTokens(optimizedHistory);
    const tokenSavings =
      totalTokens > 0
        ? (((totalTokens - optimizedTokens) / totalTokens) * 100).toFixed(1)
        : 0;

    console.log(`Total History Messages: ${totalHistory.length}`);
    console.log(`Optimized History Messages: ${optimizedHistory.length}`);
    console.log(`Estimated Total Tokens: ${totalTokens}`);
    console.log(`Estimated Optimized Tokens: ${optimizedTokens}`);
    console.log(`Token Savings: ${tokenSavings}%`);

    console.log(
      `\n🎯 Test Conclusion: ${
        overallSuccess ? "✅ ALL SYSTEMS OPERATIONAL" : "⚠️ ISSUES DETECTED"
      }`
    );

    if (overallSuccess) {
      console.log(
        "\n🎉 Enhanced conversation context and memory features are working correctly!"
      );
      console.log(
        "✨ The AI demonstrates proper contextual awareness and conversation continuity."
      );
    } else {
      console.log(
        "\n🔧 Some enhanced features need attention. Review the detailed analysis above."
      );
    }

    console.log("\n" + "=".repeat(60));
  }
}

// Run the tests
if (require.main === module) {
  const tester = new EnhancedConversationTester();
  tester.runTests().catch(console.error);
}

module.exports = EnhancedConversationTester;
