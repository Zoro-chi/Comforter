import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  loadAnonymousPreferences,
  loadAnonymousUserId,
} from "@/services/anonymousService";
import {
  AntDesign,
  FontAwesome5,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ThemedView } from "../components/ThemedView";

export default function HomeScreen() {
  const { user } = useAuth();
  console.log("HomeScreen - user.preferences:", user?.preferences);
  const { colors } = useTheme();
  const background = colors.background;
  const card = colors.surface;
  const text = colors.text;
  const secondary = colors.secondary;
  const primary = colors.primary;
  const router = useRouter();

  // Get user's name (anonymous or registered)
  const profile = (user?.preferences as any)?.userProfile || {};
  const name = profile.name || profile.nickname || user?.name || "Friend";

  // Dynamic greeting based on device time
  const now = new Date();
  const hour = now.getHours();
  let greeting = "Good Morning";
  if (hour >= 12 && hour < 18) {
    greeting = "Good Afternoon";
  } else if (hour >= 18 || hour <= 23) {
    greeting = "Good Evening";
  }

  // Debug: load anonymous preferences and ID directly
  useEffect(() => {
    (async () => {
      const anonId = await loadAnonymousUserId();
      console.log("HomeScreen AsyncStorage anon ID:", anonId);
      const anonPrefs = await loadAnonymousPreferences();
      console.log("HomeScreen AsyncStorage preferences:", anonPrefs);
    })();
  }, []);

  return (
    <ThemedView style={{ flex: 1, backgroundColor: background }}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.headerContainer}>
          <View style={styles.headerRow}>
            {/* <AntDesign
              name="heart"
              size={28}
              color={primary}
              style={styles.logoIcon}
            />
            <Text style={[styles.logoText, { color: text }]}>Comforter</Text> */}
            <View style={styles.headerIcons}>
              <TouchableOpacity style={styles.iconButton}>
                <AntDesign name="bells" size={28} color={secondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.avatarButton}
                onPress={() => router.push("/settings")}
              >
                <FontAwesome5 name="user-circle" size={28} color={secondary} />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.greeting, { color: text }]}>
            {greeting}, {name}
          </Text>
          <Text style={[styles.subtitle, { color: secondary }]}>
            How can I provide comfort today?
          </Text>
        </View>

        {/* Main Cards */}
        <View style={styles.cardGrid}>
          <TouchableOpacity
            style={[styles.card, { backgroundColor: card }]}
            activeOpacity={0.85}
            onPress={() => router.push("/chat")}
          >
            <MaterialCommunityIcons
              name="chat-processing-outline"
              size={32}
              color={primary}
              style={styles.cardIcon}
            />
            <Text style={[styles.cardTitle, { color: text }]}>AI Chat</Text>
            <Text style={[styles.cardSubtitle, { color: secondary }]}>
              Talk with spiritual AI
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.card, { backgroundColor: card }]}
            activeOpacity={0.85}
          >
            <AntDesign
              name="book"
              size={32}
              color={primary}
              style={styles.cardIcon}
            />
            <Text style={[styles.cardTitle, { color: text }]}>Scripture</Text>
            <Text style={[styles.cardSubtitle, { color: secondary }]}>
              Search & study verses
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.card, { backgroundColor: card }]}
            activeOpacity={0.85}
          >
            <FontAwesome5
              name="praying-hands"
              size={32}
              color={primary}
              style={styles.cardIcon}
            />
            <Text style={[styles.cardTitle, { color: text }]}>Prayers</Text>
            <Text style={[styles.cardSubtitle, { color: secondary }]}>
              AI-guided prayers
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.card, { backgroundColor: card }]}
            activeOpacity={0.85}
          >
            <AntDesign
              name="heart"
              size={32}
              color={primary}
              style={styles.cardIcon}
            />
            <Text style={[styles.cardTitle, { color: text }]}>Devotionals</Text>
            <Text style={[styles.cardSubtitle, { color: secondary }]}>
              Daily inspiration
            </Text>
          </TouchableOpacity>
        </View>

        {/* Today's Devotional */}
        <View style={[styles.devotionalCard, { backgroundColor: card }]}>
          <View style={styles.devotionalHeader}>
            <Text style={[styles.devotionalTitle, { color: text }]}>
              Today's Devotional
            </Text>
            <AntDesign name="book" size={20} color={secondary} />
          </View>
          <Text style={[styles.devotionalHeading, { color: text }]}>
            Finding Peace in Storm
          </Text>
          <Text style={[styles.devotionalVerse, { color: secondary }]}>
            "Be still, and know that I am God" - Psalm 46:10. In moments of
            uncertainty...
          </Text>
          <TouchableOpacity>
            <Text style={[styles.readMore, { color: primary }]}>Read More</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
    paddingHorizontal: 0,
    backgroundColor: "transparent",
  },
  headerContainer: {
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingHorizontal: 24,
    paddingBottom: 24,
    backgroundColor: "transparent",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  logoIcon: {
    marginRight: 8,
  },
  logoText: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.5,
    flex: 1,
  },
  headerIcons: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
    flex: 1,
  },
  iconButton: {
    marginRight: 8,
    backgroundColor: "rgba(0,0,0,0.04)",
    borderRadius: 20,
    padding: 6,
  },
  avatarButton: {
    backgroundColor: "rgba(0,0,0,0.04)",
    borderRadius: 20,
    padding: 4,
  },
  greeting: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "400",
    marginBottom: 8,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  card: {
    width: "47%",
    aspectRatio: 1,
    borderRadius: 18,
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardIcon: {
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 13,
    fontWeight: "400",
    textAlign: "center",
    opacity: 0.8,
  },
  devotionalCard: {
    marginHorizontal: 16,
    borderRadius: 18,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  devotionalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  devotionalTitle: {
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
  },
  devotionalHeading: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 4,
  },
  devotionalVerse: {
    fontSize: 14,
    fontWeight: "400",
    marginBottom: 8,
    opacity: 0.85,
  },
  readMore: {
    fontSize: 15,
    fontWeight: "600",
    marginTop: 2,
  },
});
