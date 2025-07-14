import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Feather, FontAwesome5, MaterialIcons } from "@expo/vector-icons";
import { Stack } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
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

  // Get user's name for personalization
  const profile = (user?.preferences as any)?.userProfile || {};
  const userName = profile.name || profile.nickname || user?.name || "Friend";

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

  const sendMessage = () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now(),
      from: "user",
      text: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsTyping(true);

    // Simulate AI response
    setTimeout(() => {
      const aiResponse: Message = {
        id: Date.now() + 1,
        from: "ai",
        text: 'I understand your concern. Let me share a comforting verse with you:\n\n"For I know the plans I have for you," declares the Lord, "plans to prosper you and not to harm you, to give you hope and a future."\n\n- Jeremiah 29:11\n\nRemember, God has a plan for your life. Would you like me to guide you through a prayer for peace?',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiResponse]);
      setIsTyping(false);
    }, 1500);
  };

  const sendQuickMessage = (message: string) => {
    setInput(message);
    setTimeout(() => sendMessage(), 100);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: "Comforter AI",
          headerTitleStyle: { fontSize: 18, fontWeight: "600" },
          headerRight: () => (
            <View style={styles.headerRight}>
              <View
                style={[
                  styles.onlineIndicator,
                  { backgroundColor: colors.success || "#00b894" },
                ]}
              />
              <Text
                style={[
                  styles.onlineText,
                  { color: colors.success || "#00b894" },
                ]}
              >
                Online
              </Text>
            </View>
          ),
        }}
      />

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
                            "For I know the plans I have for you," declares the
                            Lord, "plans to prosper you and not to harm you, to
                            give you hope and a future."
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
                { backgroundColor: colors.background },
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
              <TouchableOpacity style={styles.attachButton}>
                <Feather name="plus" size={24} color={colors.secondary} />
              </TouchableOpacity>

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
                onChangeText={setInput}
                placeholder="Type your message..."
                placeholderTextColor={colors.secondary}
                multiline
                maxLength={500}
              />

              <TouchableOpacity style={styles.voiceButton}>
                <Feather name="mic" size={20} color={colors.secondary} />
              </TouchableOpacity>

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
