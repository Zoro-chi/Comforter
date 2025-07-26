import SpeechToText from "@/components/SpeechToText";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { useThemeColor } from "@/hooks/useThemeColor";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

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

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const surfaceColor = useThemeColor({}, "surface");
  const primaryColor = useThemeColor({}, "primary");
  const textColor = useThemeColor({}, "text");
  const borderColor = useThemeColor({}, "border");
  const iconColor = useThemeColor({}, "icon");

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

  const renderTopic = (topic: string, index: number) => (
    <TouchableOpacity
      key={index}
      style={[
        styles.topicButton,
        { backgroundColor: surfaceColor, borderColor },
      ]}
    >
      <ThemedText style={styles.topicText}>{topic}</ThemedText>
    </TouchableOpacity>
  );

  const renderVerse = ({ item }: { item: Verse }) => (
    <ThemedView style={[styles.verseCard, { borderColor }]}>
      <View style={styles.verseHeader}>
        <View style={styles.verseHeaderLeft}>
          <View
            style={[styles.iconContainer, { backgroundColor: primaryColor }]}
          >
            <Feather name="book-open" size={20} color="white" />
          </View>
          <View style={styles.verseTitleContainer}>
            <ThemedText type="defaultSemiBold" style={styles.verseTitle}>
              {item.title}
            </ThemedText>
            <ThemedText style={[styles.testamentText, { opacity: 0.7 }]}>
              {item.testament}
            </ThemedText>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity style={{ marginRight: 12 }}>
            <Feather name="share" size={20} color={primaryColor} />
          </TouchableOpacity>
          <TouchableOpacity>
            <MaterialIcons
              name={item.isFavorite ? "favorite" : "favorite-border"}
              size={24}
              color={item.isFavorite ? "#E11D48" : iconColor}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.verseContentContainer}>
        <View style={[styles.quoteBorder, { borderLeftColor: primaryColor }]}>
          <ThemedText style={[styles.verseContent, { fontStyle: "italic" }]}>
            {item.content}
          </ThemedText>
        </View>
      </View>

      <View style={styles.tagsContainer}>
        {item.tags.map((tag, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.tagButton,
              { backgroundColor: surfaceColor, borderColor },
            ]}
          >
            <ThemedText style={styles.tagText}>{tag}</ThemedText>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.commentaryButton, { borderColor: "#F59E0B" }]}
        >
          <MaterialIcons name="comment" size={16} color="#F59E0B" />
          <ThemedText
            style={[styles.tagText, { color: "#F59E0B", marginLeft: 4 }]}
          >
            Commentary
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.prayerButton}>
          <MaterialIcons name="favorite" size={16} color="#8B5CF6" />
          <ThemedText
            style={[styles.tagText, { color: "#8B5CF6", marginLeft: 4 }]}
          >
            Prayer
          </ThemedText>
        </TouchableOpacity>
      </View>
    </ThemedView>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity>
          <Feather name="arrow-left" size={24} color={iconColor} />
        </TouchableOpacity>
        <ThemedText type="title" style={styles.headerTitle}>
          Scripture Search
        </ThemedText>
        <TouchableOpacity>
          <Feather name="bookmark" size={24} color={iconColor} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View
        style={[
          styles.searchContainer,
          { backgroundColor: surfaceColor, borderColor },
        ]}
      >
        <Feather
          name="search"
          size={20}
          color={iconColor}
          style={styles.searchIcon}
        />
        <TextInput
          style={[styles.searchInput, { color: textColor }]}
          placeholder="Search verses, topics, or keywords"
          placeholderTextColor={`${textColor}80`}
          value={searchText}
          onChangeText={setSearchText}
        />
        <SpeechToText
          onResult={handleSpeechResult}
          size={20}
          color={iconColor}
        />
      </View>

      {/* Tabs */}
      <View style={[styles.tabsContainer, { backgroundColor: surfaceColor }]}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tabButton,
              selectedTab === tab && { backgroundColor: primaryColor },
            ]}
            onPress={() => setSelectedTab(tab)}
          >
            <ThemedText
              style={[
                styles.tabText,
                selectedTab === tab && { color: "white" },
              ]}
            >
              {tab}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Popular Topics */}
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Popular Topics
        </ThemedText>
        <View style={styles.topicsContainer}>
          {topics.map((topic, index) => renderTopic(topic, index))}
        </View>

        {/* Verses List */}
        <FlatList
          data={verses}
          renderItem={renderVerse}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          contentContainerStyle={styles.versesList}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  prayerButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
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
