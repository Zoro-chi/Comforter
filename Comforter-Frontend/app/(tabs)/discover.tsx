import CommentaryModal from "@/components/CommentaryModal";
import SpeechToText from "@/components/SpeechToText";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { useTheme } from "@/contexts/ThemeContext";
import { useCommentary } from "@/hooks/useCommentary";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from "react-native";
import { isValidInput, sanitizeInput } from "../../utils/inputSanitizer";

interface Verse {
  id: string;
  title: string;
  testament: "Old Testament" | "New Testament";
  content: string;
  tags: string[];
  isFavorite: boolean;
}

const DiscoverScreen = () => {
  const [selectedTab, setSelectedTab] = useState("All Verses");
  const [searchText, setSearchText] = useState("");

  // Use our custom hook for commentary
  const {
    showCommentaryModal,
    commentary,
    commentaryLoading,
    fetchCommentary,
    closeCommentaryModal,
  } = useCommentary();

  // Theme colors
  const { colors } = useTheme();
  const background = colors.background;
  const surface = colors.surface;
  const primary = colors.primary;
  const text = colors.text;
  const border = colors.border;
  const icon = colors.icon;

  const topics = ["Peace", "Love", "Faith", "Hope", "Strength"];
  const tabs = ["All Verses", "Old Testament", "New Testament"];

  const verses: Verse[] = [
    {
      id: "1",
      title: "Philippians 4:6-7",
      testament: "New Testament",
      content: `"Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which transcends all understanding, will guard your hearts and your minds in Christ Jesus."`,
      tags: ["Peace", "Prayer"],
      isFavorite: false,
    },
    {
      id: "2",
      title: "Jeremiah 29:11",
      testament: "Old Testament",
      content: `"For I know the plans I have for you," declares the Lord, "plans to prosper you and not to harm you, to give you hope and a future."`,
      tags: ["Hope", "Future"],
      isFavorite: true,
    },
  ];

  const handleSpeechResult = (transcript: string) => {
    setSearchText(transcript);
  };

  const handleSearchTextChange = (input: string) => {
    const sanitized = sanitizeInput(input);
    if (isValidInput(sanitized)) {
      setSearchText(sanitized);
    } else {
      setSearchText(""); // Optionally show a warning
    }
  };

  // Handler to show commentary
  const handleShowCommentary = (verse: Verse) => {
    fetchCommentary(verse.content);
  };

  const renderTopic = (topic: string, index: number) => (
    <TouchableOpacity key={index}>
      <ThemedView
        style={[
          styles.topicButton,
          { borderColor: border, backgroundColor: surface },
        ]}
        lightColor={surface}
        darkColor={surface}
      >
        <ThemedText style={[styles.topicText, { color: text }]}>
          {topic}
        </ThemedText>
      </ThemedView>
    </TouchableOpacity>
  );

  const renderVerse = ({ item }: { item: Verse }) => (
    <ThemedView
      style={[
        styles.verseCard,
        { borderColor: border, backgroundColor: surface },
      ]}
    >
      <ThemedView style={[styles.verseHeader, { backgroundColor: surface }]}>
        <ThemedView
          style={[styles.verseHeaderLeft, { backgroundColor: surface }]}
        >
          <ThemedView
            style={[styles.iconContainer, { backgroundColor: primary }]}
          >
            <Feather name="book-open" size={20} color="white" />
          </ThemedView>
          <ThemedView
            style={[styles.verseTitleContainer, { backgroundColor: surface }]}
          >
            <ThemedText
              type="defaultSemiBold"
              style={[styles.verseTitle, { color: text }]}
            >
              {item.title}
            </ThemedText>
            <ThemedText
              style={[styles.testamentText, { opacity: 0.7, color: text }]}
            >
              {item.testament}
            </ThemedText>
          </ThemedView>
        </ThemedView>
        <ThemedView
          style={[
            { flexDirection: "row", alignItems: "center" },
            { backgroundColor: surface },
          ]}
        >
          <TouchableOpacity style={{ marginRight: 12 }}>
            <Feather name="share" size={20} color={primary} />
          </TouchableOpacity>
          <TouchableOpacity>
            <MaterialIcons
              name={item.isFavorite ? "favorite" : "favorite-border"}
              size={24}
              color={item.isFavorite ? "#E11D48" : icon}
            />
          </TouchableOpacity>
        </ThemedView>
      </ThemedView>

      <ThemedView
        style={[styles.verseContentContainer, { backgroundColor: surface }]}
      >
        <ThemedView
          style={[
            styles.quoteBorder,
            { borderLeftColor: primary, backgroundColor: surface },
          ]}
        >
          <ThemedText
            style={[styles.verseContent, { fontStyle: "italic", color: text }]}
          >
            {item.content}
          </ThemedText>
        </ThemedView>
      </ThemedView>

      <ThemedView style={[styles.tagsContainer, { backgroundColor: surface }]}>
        {item.tags.map((tag, index) => (
          <TouchableOpacity key={index}>
            <ThemedView
              style={[
                styles.tagButton,
                { borderColor: border, backgroundColor: surface },
              ]}
              lightColor={surface}
              darkColor={surface}
            >
              <ThemedText style={[styles.tagText, { color: text }]}>
                {tag}
              </ThemedText>
            </ThemedView>
          </TouchableOpacity>
        ))}

        {/* Commentary Button */}
        <TouchableOpacity
          style={[
            styles.commentaryButton,
            { borderColor: primary, backgroundColor: surface },
          ]}
          onPress={() => handleShowCommentary(item)}
        >
          <Feather name="message-square" size={16} color={primary} />
          <ThemedText style={[styles.commentaryButtonText, { color: primary }]}>
            Commentary
          </ThemedText>
        </TouchableOpacity>
      </ThemedView>
    </ThemedView>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: background }]}>
      <ThemedView
        style={[styles.innerContainer, { backgroundColor: background }]}
      >
        {/* Header */}
        <ThemedView style={[styles.header, { backgroundColor: background }]}>
          <ThemedText
            type="title"
            style={[styles.headerTitle, { color: text }]}
          >
            Scripture Search
          </ThemedText>
        </ThemedView>

        {/* Search Bar */}
        <ThemedView
          style={[styles.searchContainer, { borderColor: border }]}
          lightColor={surface}
          darkColor={surface}
        >
          <Feather
            name="search"
            size={20}
            color={icon}
            style={styles.searchIcon}
          />
          <TextInput
            style={[styles.searchInput, { color: text }]}
            placeholder="Search verses, topics, or keywords"
            placeholderTextColor={`${text}80`}
            value={searchText}
            onChangeText={handleSearchTextChange}
          />
          <SpeechToText onResult={handleSpeechResult} size={20} color={icon} />
        </ThemedView>

        {/* Tabs */}
        <ThemedView
          style={styles.tabsContainer}
          lightColor={surface}
          darkColor={surface}
        >
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tabButton,
                selectedTab === tab && { backgroundColor: primary },
              ]}
              onPress={() => setSelectedTab(tab)}
            >
              <ThemedText
                style={[
                  styles.tabText,
                  selectedTab === tab ? { color: "white" } : { color: primary },
                ]}
              >
                {tab}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>

        <ScrollView
          style={[styles.content, { backgroundColor: background }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Popular Topics */}
          <ThemedText
            type="defaultSemiBold"
            style={[styles.sectionTitle, { color: text }]}
          >
            Popular Topics
          </ThemedText>
          <ThemedView
            style={[styles.topicsContainer, { backgroundColor: background }]}
          >
            {topics.map((topic, index) => renderTopic(topic, index))}
          </ThemedView>

          {/* Verses List */}
          <FlatList
            data={verses}
            renderItem={renderVerse}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            contentContainerStyle={styles.versesList}
          />
        </ScrollView>

        {/* Commentary Modal - Using our reusable component */}
        <CommentaryModal
          visible={showCommentaryModal}
          onClose={closeCommentaryModal}
          commentary={commentary}
          isLoading={commentaryLoading}
        />
      </ThemedView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  innerContainer: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 8,
    borderWidth: 2,
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  tabsContainer: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "500",
  },
  content: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
  },
  topicsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: 12,
    marginBottom: 8,
  },
  topicButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    margin: 4,
    borderWidth: 1,
  },
  topicText: {
    fontSize: 14,
    fontWeight: "500",
  },
  versesList: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  verseCard: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  verseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  verseHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  verseTitleContainer: {
    flex: 1,
  },
  verseTitle: {
    fontSize: 16,
  },
  testamentText: {
    fontSize: 14,
    marginTop: 2,
  },
  verseContentContainer: {
    marginVertical: 8,
  },
  quoteBorder: {
    borderLeftWidth: 3,
    paddingLeft: 12,
  },
  verseContent: {
    fontSize: 15,
    lineHeight: 22,
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
  },
  tagButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
  },
  commentaryButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
  },
  commentaryButtonText: {
    fontSize: 12,
    fontWeight: "500",
    marginLeft: 4,
  },
  prayerButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "500",
  },
  bottomBar: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 80,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 32,
    borderTopWidth: 0,
  },
  bottomBarButton: {
    alignItems: "center",
  },
  bottomBarText: {
    fontSize: 12,
    marginTop: 4,
  },
  shareButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default DiscoverScreen;
