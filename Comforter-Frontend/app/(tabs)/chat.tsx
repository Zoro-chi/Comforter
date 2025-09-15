import SpeechToText from "@/components/SpeechToText";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Feather, FontAwesome5, MaterialIcons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import useDisplayName from "@/hooks/useDisplayName";
import { aiService } from "@/services/aiService";
import { useToast } from "@/hooks/useToast";
import { ChatPageSEO } from "@/components/EnhancedSEO";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { isValidInput, sanitizeInput } from "../../utils/inputSanitizer";

interface Message {
  id: number;
  from: "ai" | "user";
  text: string;
  timestamp: Date;
}

export default function ChatScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const scrollViewRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

  // Display name for personalization (shared hook)
  const userName = useDisplayName();
  const toast = useToast();

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      from: "ai",
      text: "Hello! I'm here to provide spiritual guidance and comfort. How can I help you today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // On mount, try to restore conversation from saved conversation_id
  useEffect(() => {
    (async () => {
      try {
        const savedConvId = await AsyncStorage.getItem("conversation_id");
        if (savedConvId) {
          const convResp = await aiService.getConversation(savedConvId);
          if (convResp && Array.isArray(convResp.conversation)) {
            // convert to local Message[] shape
            const restored: Message[] = convResp.conversation.map(
              (m: any, idx: number) => ({
                id: Date.now() + idx + 1,
                from: m.role === "user" ? "user" : "ai",
                text: m.content || "",
                timestamp: new Date(m.ts || Date.now()),
              })
            );
            setMessages(restored.length ? restored : []);
          }
        }
      } catch (e) {
        console.warn("Failed to restore conversation", e);
      }
    })();
  }, []);

  const sendMessage = () => {
    if (!input.trim()) return;

    const text = input.trim();

    const userMessage: Message = {
      id: Date.now(),
      from: "user",
      text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsTyping(true);

    (async () => {
      try {
        // Convert frontend messages to conversation history format (excluding the initial AI greeting)
        const conversation_history = messages
          .filter((msg) => !(msg.id === 1 && msg.from === "ai")) // Exclude initial greeting
          .map((msg) => ({
            role: msg.from === "user" ? "user" : "assistant",
            content: msg.text,
          }));

        // Provide light context to help personalization
        const payload = {
          message: text,
          context: { userName },
          conversation_history,
        } as any;

        const response = await aiService.sendChatMessage(payload);

        // Debug: log the actual response structure
        console.log(
          "Chat response received:",
          JSON.stringify(response, null, 2)
        );

        // Normalize response shapes - AI service returns ChatResponse with 'message' field
        let replyText = "";
        if (!response) {
          replyText = "No response from server.";
        } else if (typeof response === "string") {
          replyText = response;
        } else if (response?.message) {
          // Check if the message contains an error about function calls
          if (
            response.message.includes("I'm sorry, I encountered an error") ||
            response.message.includes("failed_generation")
          ) {
            // Extract the actual generated content from the error
            try {
              const errorMatch = response.message.match(
                /'failed_generation': '([^']+)'/
              );
              if (errorMatch && errorMatch[1]) {
                // Clean up escaped quotes and remove function call syntax
                let extractedText = errorMatch[1]
                  .replace(/\\'/g, "'")
                  .replace(/\\n/g, "\n")
                  .replace(/<generate_prayer>.*?<\/generate_prayer>/g, "")
                  .trim();

                if (extractedText) {
                  replyText = extractedText;
                } else {
                  replyText =
                    "I apologize, but I encountered a technical issue while generating my response. Please try asking your question again.";
                }
              } else {
                replyText =
                  "I apologize, but I encountered a technical issue while generating my response. Please try asking your question again.";
              }
            } catch (e) {
              console.warn("Failed to extract content from error response:", e);
              replyText =
                "I apologize, but I encountered a technical issue while generating my response. Please try asking your question again.";
            }
          } else {
            replyText = response.message;
          }
        } else if (response?.text) {
          replyText = response.text;
        } else if (response?.response) {
          replyText =
            typeof response.response === "string"
              ? response.response
              : JSON.stringify(response.response);
        } else {
          replyText = JSON.stringify(response);
        }

        const aiResponse: Message = {
          id: Date.now() + 1,
          from: "ai",
          text: replyText,
          timestamp: new Date(),
        };

        // Persist conversation_id if present in backend response
        try {
          const convId =
            response?.conversation_id ||
            response?.conversationId ||
            response?.conversation?.conversation_id;
          if (convId) {
            await AsyncStorage.setItem("conversation_id", String(convId));
          }
        } catch (e) {
          console.warn("Failed to persist conversation_id", e);
        }

        setMessages((prev) => [...prev, aiResponse]);
      } catch (error) {
        console.error("Failed to send chat message:", error);
        // If this is a structured rate-limit error, surface friendly message
        if ((error as any)?.isRateLimit) {
          const info = (error as any).rateLimitInfo;
          const msg =
            info?.message ||
            (info?.seconds_until_reset
              ? `Rate limit exceeded. Try again in ${info.seconds_until_reset} seconds.`
              : "Rate limit exceeded. Please try later.");
          toast.info(msg, "Rate limited");
          const errMsg: Message = {
            id: Date.now() + 2,
            from: "ai",
            text: msg,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, errMsg]);
        } else {
          const errMsg: Message = {
            id: Date.now() + 2,
            from: "ai",
            text: "Sorry — I couldn't reach the server. Please try again.",
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, errMsg]);
        }
      } finally {
        setIsTyping(false);
      }
    })();
  };

  const sendQuickMessage = (message: string) => {
    setInput(message);
    setTimeout(() => sendMessage(), 100);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  // Handle speech-to-text result
  const handleSpeechResult = (result: string) => {
    setInput(result);
  };

  const handleInputChange = (text: string) => {
    const sanitized = sanitizeInput(text);
    if (isValidInput(sanitized)) {
      setInput(sanitized);
    } else {
      setInput(""); // Optionally show a warning
    }
  };

  return (
    <>
      {/* SEO optimization for Chat page */}
      <ChatPageSEO />
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.background }}
        edges={["top", "left", "right"]}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
        >
          <View style={{ flex: 1, backgroundColor: colors.background }}>
            <StatusBar
              backgroundColor={colors.background}
              barStyle="dark-content"
            />

            <ScrollView
              ref={scrollViewRef}
              style={styles.messagesContainer}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((msg) => (
                <View key={msg.id} style={styles.messageWrapper}>
                  {msg.from === "ai" && (
                    <View style={styles.aiAvatarContainer}>
                      <View
                        style={[
                          styles.aiAvatar,
                          { backgroundColor: colors.primary + "20" },
                        ]}
                      >
                        <MaterialIcons
                          name="psychology"
                          size={20}
                          color={colors.primary}
                        />
                      </View>
                    </View>
                  )}

                  <View
                    style={[
                      styles.messageBubble,
                      msg.from === "ai" ? styles.aiBubble : styles.userBubble,
                      {
                        backgroundColor:
                          msg.from === "ai" ? colors.surface : colors.primary,
                        alignSelf:
                          msg.from === "ai" ? "flex-start" : "flex-end",
                      },
                    ]}
                  >
                    {msg.text.includes("Jeremiah 29:11") ? (
                      <View>
                        <Text
                          style={{
                            color: msg.from === "ai" ? colors.text : "#fff",
                            lineHeight: 20,
                          }}
                        >
                          I understand your concern. Let me share a comforting
                          verse with you:
                        </Text>
                        <View
                          style={[
                            styles.verseContainer,
                            { borderLeftColor: colors.primary + "60" },
                          ]}
                        >
                          <Text
                            style={[
                              styles.verseText,
                              {
                                color: msg.from === "ai" ? colors.text : "#fff",
                              },
                            ]}
                          >
                            &ldquo;For I know the plans I have for you,&rdquo;
                            declares the Lord, &ldquo;plans to prosper you and
                            not to harm you, to give you hope and a
                            future.&rdquo;
                          </Text>
                          <Text
                            style={[
                              styles.verseReference,
                              { color: colors.secondary },
                            ]}
                          >
                            - Jeremiah 29:11
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: msg.from === "ai" ? colors.text : "#fff",
                            lineHeight: 20,
                          }}
                        >
                          Remember, God has a plan for your life. Would you like
                          me to guide you through a prayer for peace?
                        </Text>
                      </View>
                    ) : (
                      <Text
                        style={{
                          color: msg.from === "ai" ? colors.text : "#fff",
                          lineHeight: 20,
                        }}
                      >
                        {msg.text}
                      </Text>
                    )}
                  </View>

                  {msg.from === "user" && (
                    <View style={styles.userAvatarContainer}>
                      <View
                        style={[
                          styles.userAvatar,
                          { backgroundColor: colors.primary + "20" },
                        ]}
                      >
                        <FontAwesome5
                          name="user"
                          size={16}
                          color={colors.primary}
                        />
                      </View>
                    </View>
                  )}

                  <Text style={[styles.timestamp, { color: colors.secondary }]}>
                    {formatTime(msg.timestamp)}
                  </Text>
                </View>
              ))}

              {isTyping && (
                <View style={styles.messageWrapper}>
                  <View style={styles.aiAvatarContainer}>
                    <View
                      style={[
                        styles.aiAvatar,
                        { backgroundColor: colors.primary + "20" },
                      ]}
                    >
                      <MaterialIcons
                        name="psychology"
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                  </View>
                  <View
                    style={[
                      styles.typingBubble,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <View style={styles.typingIndicator}>
                      <View
                        style={[
                          styles.typingDot,
                          { backgroundColor: colors.secondary },
                        ]}
                      />
                      <View
                        style={[
                          styles.typingDot,
                          { backgroundColor: colors.secondary },
                        ]}
                      />
                      <View
                        style={[
                          styles.typingDot,
                          { backgroundColor: colors.secondary },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Quick Action Buttons */}
            <View
              style={[
                styles.quickActionsContainer,
                {
                  backgroundColor: colors.background,
                },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickActions}
              >
                <TouchableOpacity
                  style={[
                    styles.quickButton,
                    { backgroundColor: colors.surface },
                  ]}
                  onPress={() =>
                    sendQuickMessage(
                      "Can you help me find some scripture about peace?"
                    )
                  }
                >
                  <Feather name="book" size={18} color={colors.primary} />
                  <Text style={[styles.quickText, { color: colors.text }]}>
                    Scripture search
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.quickButton,
                    { backgroundColor: colors.surface },
                  ]}
                  onPress={() =>
                    sendQuickMessage("I would like a daily prayer")
                  }
                >
                  <FontAwesome5
                    name="praying-hands"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={[styles.quickText, { color: colors.text }]}>
                    Daily prayer
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.quickButton,
                    { backgroundColor: colors.surface },
                  ]}
                  onPress={() =>
                    sendQuickMessage("I need some spiritual guidance")
                  }
                >
                  <MaterialIcons
                    name="psychology"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={[styles.quickText, { color: colors.text }]}>
                    Guidance
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>

            {/* Input Container */}
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.background,
                  borderTopColor: colors.border,
                  paddingBottom: insets.bottom,
                },
              ]}
            >
              <TextInput
                style={[
                  styles.textInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                value={input}
                onChangeText={handleInputChange}
                placeholder="Type your message..."
                placeholderTextColor={colors.secondary}
                multiline
                maxLength={500}
              />

              <SpeechToText
                onResult={handleSpeechResult}
                size={20}
                color={colors.secondary}
              />

              <TouchableOpacity
                onPress={sendMessage}
                style={[styles.sendButton, { backgroundColor: colors.primary }]}
                disabled={!input.trim()}
              >
                <Feather name="send" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  onlineText: {
    fontSize: 14,
    fontWeight: "500",
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 8,
  },
  messageWrapper: {
    marginBottom: 16,
    position: "relative",
  },
  aiAvatarContainer: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  aiAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  userAvatarContainer: {
    position: "absolute",
    right: 0,
    top: 0,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  messageBubble: {
    maxWidth: "75%",
    padding: 12,
    borderRadius: 16,
    marginHorizontal: 40,
  },
  aiBubble: {
    borderBottomLeftRadius: 4,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  verseContainer: {
    borderLeftWidth: 3,
    paddingLeft: 12,
    marginVertical: 8,
  },
  verseText: {
    fontStyle: "italic",
    lineHeight: 20,
    marginBottom: 4,
  },
  verseReference: {
    fontSize: 14,
    fontWeight: "600",
  },
  timestamp: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
  typingBubble: {
    maxWidth: "75%",
    padding: 16,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    marginLeft: 40,
  },
  typingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.6,
  },
  quickActionsContainer: {
    paddingVertical: 8,
  },
  quickActions: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  quickText: {
    fontSize: 14,
    fontWeight: "500",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
    outlineColor: "transparent",
  },
  attachButton: {
    padding: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    fontSize: 16,
  },
  voiceButton: {
    padding: 10,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
});
