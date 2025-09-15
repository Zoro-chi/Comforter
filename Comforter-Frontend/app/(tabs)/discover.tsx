import CommentaryModal from "@/components/CommentaryModal";
import SpeechToText from "@/components/SpeechToText";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { useAuth } from "@/contexts/AuthContext";
import { useSafeColors } from "@/hooks/useSafeColors";
import { useCommentary } from "@/hooks/useCommentary";
import { useSearch } from "@/hooks/useSearch";
import { determineTestament } from "@/utils/bibleUtils";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import { DiscoverPageSEO } from "@/components/EnhancedSEO";
import React, { useState, useEffect, useMemo } from "react";
import {
  FlatList,
  SectionList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Platform,
  Alert,
} from "react-native";
import * as Linking from "expo-linking";
import { bookmarkService } from "@/services/bookmarkService";
import { useToast } from "@/hooks/useToast";
import { router } from "expo-router";
import { isValidInput, sanitizeInput } from "../../utils/inputSanitizer";

interface Verse {
  id: string;
  title: string;
  testament: "Old Testament" | "New Testament";
  content: string;
  tags: string[];
  isFavorite: boolean;
}

// UI display type for verses
type DisplayVerse = {
  id: string;
  book_name: string;
  chapter: number;
  verse: number;
  reference: string;
  testament: "Old Testament" | "New Testament";
  text: string;
  book_id?: number;
  verse_text?: string;
};

// Transform search results to display format
const transformSearchResults = (results: any[]): DisplayVerse[] => {
  if (!results || !Array.isArray(results)) {
    console.warn("[discover] Invalid search results:", results);
    return [];
  }

  return results.map((result, index) => {
    // Handle multiple data formats from different search types
    const bookName = result.book_name || result.book || "Unknown";
    const chapter = result.chapter || result.chapter_number || 0;
    const verse = result.verse || result.verse_number || 0;
    const text = result.verse_text || result.text || result.content || "";

    // Create a proper reference string
    const reference = result.reference || `${bookName} ${chapter}:${verse}`;

    return {
      id:
        result.id?.toString() ||
        result.verse_id?.toString() ||
        `verse-${index}`,
      book_name: bookName,
      chapter,
      verse,
      reference,
      testament: result.testament || determineTestament(bookName),
      text,
      book_id: result.book_id,
      verse_text: text, // Ensure verse_text is populated
    };
  });
};

const DiscoverScreen = () => {
  const [selectedTab, setSelectedTab] = useState("All Verses");
  const [searchText, setSearchText] = useState("");
  const [useAISearch, setUseAISearch] = useState(false);

  // Get user's preferred scripture version
  const { user } = useAuth();
  const getUserPreferredTranslation = () => {
    const preferences = (user?.preferences as any) || {};
    const spiritual = preferences.spiritualPreferences || {};
    const scriptureVersion = spiritual.scriptureVersion || "kjv";

    // Convert preference value to backend translation code
    const translationMap: { [key: string]: string } = {
      asv: "ASV",
      bsb: "BSB",
      kjv: "KJV",
      esv: "ESV",
      niv: "NIV",
    };

    const translation = translationMap[scriptureVersion] || "KJV";

    // Debug logging
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log(
        `[Discover] User preferred scripture version: ${scriptureVersion} -> ${translation}`
      );
    }

    return translation;
  };

  const preferredTranslation = getUserPreferredTranslation();

  // Use search hook for Bible/AI search
  const {
    searchResults,
    loading: searchLoading,
    loadingMore,
    error: searchError,
    hasSearched,
    hasMore,
    search,
    loadMore,
    clearSearch,
  } = useSearch({
    useAISearch,
    translation: preferredTranslation,
    limit: 100, // Increased limit to get more diverse results
  });

  // Use our custom hook for commentary
  const {
    showCommentaryModal,
    commentary,
    commentaryLoading,
    fetchCommentary,
    closeCommentaryModal,
  } = useCommentary();

  // Use safe colors for consistent theming
  const { colors, isDark } = useSafeColors();
  const background = colors.background;
  const surface = colors.surface;
  const primary = colors.primary;
  const text = colors.text;
  const border = colors.border;
  const icon = colors.icon;
  const secondary = colors.secondary;

  // Toast for user feedback
  const toast = useToast();

  // Track liked verses (using verse reference as key)
  const [likedVerses, setLikedVerses] = useState<Set<string>>(new Set());
  const [bookmarksLoaded, setBookmarksLoaded] = useState(false);
  const topics = ["Peace", "Love", "Faith", "Hope", "Strength"];
  const tabs = ["All Verses", "Old Testament", "New Testament"];

  // Load user's bookmarks to populate liked verses
  useEffect(() => {
    const loadBookmarks = async () => {
      if (!user || bookmarksLoaded) return;

      try {
        const bookmarks = await bookmarkService.getUserBookmarks();
        const bookmarkedReferences = new Set(
          bookmarks
            .filter(
              (bookmark) => bookmark.category === "verse" && bookmark.reference
            )
            .map((bookmark) => bookmark.reference!)
        );
        setLikedVerses(bookmarkedReferences);
        setBookmarksLoaded(true);
      } catch (error) {
        console.error("Error loading bookmarks:", error);
        setBookmarksLoaded(true); // Still mark as loaded to avoid infinite retries
      }
    };

    loadBookmarks();
  }, [user, bookmarksLoaded]);

  // Reset bookmarks loading state when user changes to reload their bookmarks
  useEffect(() => {
    setBookmarksLoaded(false);
  }, [user?.id]); // Only reset when user ID changes, not when user logs out

  // Sample verses for when no search is performed
  const sampleVerses: DisplayVerse[] = [
    {
      id: "1",
      book_name: "Philippians",
      chapter: 4,
      verse: 6,
      reference: "Philippians 4:6-7",
      testament: "New Testament",
      text: `"Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which transcends all understanding, will guard your hearts and your minds in Christ Jesus."`,
    },
    {
      id: "2",
      book_name: "Jeremiah",
      chapter: 29,
      verse: 11,
      reference: "Jeremiah 29:11",
      testament: "Old Testament",
      text: `"For I know the plans I have for you," declares the Lord, "plans to prosper you and not to harm you, to give you hope and a future."`,
    },
  ];

  // Group search results by testament for better UX
  const sectionedData = useMemo(() => {
    console.log("[discover] Processing sectioned data:", {
      hasSearched,
      searchResultsLength: searchResults?.length || 0,
      searchResults: searchResults?.slice(0, 2), // Log first 2 results for debugging
    });

    let versesToShow: DisplayVerse[] = [];

    if (hasSearched && searchResults?.length > 0) {
      versesToShow = transformSearchResults(searchResults);
      console.log("[discover] Transformed verses:", versesToShow?.slice(0, 2));
    } else if (!hasSearched) {
      versesToShow = sampleVerses;
    }

    // If no verses to show, return empty sections
    if (!versesToShow || versesToShow.length === 0) {
      return [];
    }

    // Filter by selected tab
    if (selectedTab !== "All Verses") {
      const filteredVerses = versesToShow.filter(
        (verse) => verse.testament === selectedTab
      );
      return filteredVerses.length > 0
        ? [
            {
              title: selectedTab,
              data: filteredVerses,
            },
          ]
        : [];
    }

    // Group by testament for "All Verses" tab
    const oldTestament = versesToShow.filter(
      (v) => v.testament === "Old Testament"
    );
    const newTestament = versesToShow.filter(
      (v) => v.testament === "New Testament"
    );

    const sections = [];
    if (oldTestament.length > 0) {
      sections.push({
        title: "Old Testament",
        data: oldTestament,
      });
    }
    if (newTestament.length > 0) {
      sections.push({
        title: "New Testament",
        data: newTestament,
      });
    }

    return sections;
  }, [hasSearched, searchResults, sampleVerses, selectedTab]);

  // Auto-search when search text changes (with debounce)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchText.trim()) {
        search(searchText.trim());
      } else {
        clearSearch();
      }
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [searchText, search, clearSearch]);

  // Handle topic selection
  const handleTopicPress = (topic: string) => {
    setSearchText(topic);
  };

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
  const handleShowCommentary = (verse: DisplayVerse) => {
    // Extract book name, chapter, and verse number for better context
    const bookName = verse.book_name;
    const chapter = verse.chapter;
    const verseNumber = verse.verse;

    // Debug logging
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[discover] handleShowCommentary called with:", {
        bookName,
        chapter,
        verseNumber,
        textLength: verse.text?.length || 0,
        text: verse.text?.substring(0, 100) + "...", // First 100 chars
      });
    }

    if (bookName && chapter && verseNumber && verse.text?.trim()) {
      fetchCommentary(verse.text, bookName, chapter, verseNumber);
    } else {
      // Fallback to just the text with reference
      const fallbackText = verse.text?.trim() || "No verse text available";
      fetchCommentary(`${verse.reference}\n\n${fallbackText}`);
    }
  };

  // Handler to like/bookmark a verse
  const handleLikeVerse = async (verse: DisplayVerse) => {
    if (!user) {
      Alert.alert("Sign In Required", "Please sign in to bookmark verses", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign In", onPress: () => router.push("/auth") },
      ]);
      return;
    }

    const verseReference = verse.reference;
    const isLiked = likedVerses.has(verseReference);

    try {
      if (isLiked) {
        // Find and remove the bookmark from the backend
        const bookmarks = await bookmarkService.getUserBookmarks();
        const bookmarkToDelete = bookmarks.find(
          (bookmark) =>
            bookmark.reference === verseReference &&
            bookmark.category === "verse"
        );

        if (bookmarkToDelete) {
          await bookmarkService.deleteBookmark(bookmarkToDelete.id);
        }

        // Remove from local state
        setLikedVerses((prev) => {
          const newSet = new Set(prev);
          newSet.delete(verseReference);
          return newSet;
        });
        toast.success("Removed from bookmarks");
      } else {
        // Add to bookmarks
        await bookmarkService.bookmarkVerse(
          verseReference,
          verse.text,
          `Bookmarked from Discover - ${verse.testament}`
        );

        setLikedVerses((prev) => new Set([...prev, verseReference]));
        toast.success("Added to bookmarks");
      }
    } catch (error) {
      console.error("Error bookmarking verse:", error);
      toast.error("Failed to bookmark verse");
    }
  };

  // Handler to share a verse
  const handleShareVerse = async (verse: DisplayVerse) => {
    try {
      const shareText = `${verse.reference}\n\n"${verse.text}"\n\nShared from Comforter App`;

      // Create deep link using Linking.createURL like in bookmarks
      const path = `/(tabs)/scripture?book=${encodeURIComponent(
        verse.book_name
      )}&chapter=${verse.chapter}&verses=${verse.verse}`;
      const deepLink = Linking.createURL(path);

      const sharePayload: any = {
        title: verse.reference,
      };

      // Platform-specific sharing (matching bookmark logic)
      if (Platform.OS === "android") {
        sharePayload.message = `${shareText}\n\nOpen in Comforter: ${deepLink}`;
      } else {
        sharePayload.message = shareText;
        sharePayload.url = deepLink;
      }

      const result = await Share.share(sharePayload);
      if (result.action === Share.sharedAction) {
        toast.success("Verse shared successfully");
      }
    } catch (error) {
      console.error("Error sharing verse:", error);
      toast.error("Failed to share verse");
    }
  };

  const renderTopic = (topic: string, index: number) => (
    <TouchableOpacity
      key={index}
      onPress={() => handleTopicPress(topic)}
      activeOpacity={0.7}
    >
      <ThemedView
        style={[
          styles.topicButton,
          {
            borderColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.1)",
            backgroundColor: surface,
          },
        ]}
        lightColor={surface}
        darkColor={surface}
      >
        <ThemedText style={[styles.topicText, { color: primary }]}>
          {topic}
        </ThemedText>
      </ThemedView>
    </TouchableOpacity>
  );

  const renderListHeader = () => (
    <ThemedView style={[{ backgroundColor: background }]}>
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
    </ThemedView>
  );

  const renderListFooter = () => {
    if (!loadingMore) return null;
    return (
      <ThemedView
        style={[styles.loadingFooter, { backgroundColor: background }]}
      >
        <ActivityIndicator size="small" color={primary} />
        <ThemedText style={[styles.loadingText, { color: text }]}>
          Loading more verses...
        </ThemedText>
      </ThemedView>
    );
  };

  const handleLoadMore = () => {
    if (hasMore && !loadingMore && searchResults.length > 0) {
      loadMore();
    }
  };

  const renderVerse = ({ item }: { item: DisplayVerse }) => (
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
              {item.reference}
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
          <TouchableOpacity
            style={{ marginRight: 12 }}
            onPress={() => handleShareVerse(item)}
          >
            <Feather name="share" size={20} color={primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleLikeVerse(item)}>
            <MaterialIcons
              name={
                likedVerses.has(item.reference) ? "favorite" : "favorite-border"
              }
              size={24}
              color={likedVerses.has(item.reference) ? "#e74c3c" : icon}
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
            {item.text}
          </ThemedText>
        </ThemedView>
      </ThemedView>

      <ThemedView style={[styles.tagsContainer, { backgroundColor: surface }]}>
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
    <>
      {/* SEO optimization for Discover page */}
      <DiscoverPageSEO />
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
              placeholderTextColor={
                isDark ? "rgba(248, 246, 255, 0.5)" : "rgba(45, 27, 105, 0.5)"
              }
              value={searchText}
              onChangeText={handleSearchTextChange}
            />
            {searchLoading && (
              <ThemedView
                style={[styles.loadingContainer, { backgroundColor: surface }]}
              >
                <ActivityIndicator
                  size="small"
                  color={primary}
                  style={{ marginHorizontal: 8 }}
                />
              </ThemedView>
            )}
            <SpeechToText
              onResult={handleSpeechResult}
              size={20}
              color={icon}
            />
          </ThemedView>

          {/* AI Search Toggle */}
          {/* <ThemedView
          style={[
            styles.searchOptionsContainer,
            { backgroundColor: background },
          ]}
        >
          <ThemedView
            style={{ flexDirection: "row", alignItems: "center", flex: 1 }}
          >
            <ThemedText style={[styles.searchModeLabel, { color: text }]}>
              Search Mode:
            </ThemedText>
            <TouchableOpacity
              style={[
                styles.searchModeToggle,
                {
                  backgroundColor: useAISearch ? primary : surface,
                  borderColor: border,
                  marginLeft: 8,
                },
              ]}
              onPress={() => setUseAISearch(!useAISearch)}
            >
              <ThemedText
                style={[
                  styles.searchModeText,
                  { color: useAISearch ? "white" : text },
                ]}
              >
                {useAISearch ? "🤖 AI Search" : "📖 Bible Search"}
              </ThemedText>
            </TouchableOpacity>
          </ThemedView>

          {!useAISearch && (
            <ThemedView style={{ alignItems: "flex-end" }}>
              <ThemedText
                style={[
                  styles.translationIndicator,
                  { color: text, opacity: 0.7 },
                ]}
              >
                {preferredTranslation}
              </ThemedText>
            </ThemedView>
          )}
        </ThemedView> */}

          {/* Search Error */}
          {searchError && (
            <ThemedView
              style={[styles.errorContainer, { backgroundColor: background }]}
            >
              <ThemedText
                style={[
                  styles.errorText,
                  { color: isDark ? "#ff6b95" : "#E11D48" },
                ]}
              >
                ⚠️ {searchError}
              </ThemedText>
            </ThemedView>
          )}

          {/* Search Results Summary */}
          {hasSearched && (
            <ThemedView
              style={[styles.resultsContainer, { backgroundColor: background }]}
            >
              <ThemedText style={[styles.resultsText, { color: text }]}>
                {searchLoading
                  ? "Searching..."
                  : searchResults.length === 0
                  ? "No verses found"
                  : `Found ${searchResults.length} verse${
                      searchResults.length !== 1 ? "s" : ""
                    }`}
              </ThemedText>
            </ThemedView>
          )}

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
                    selectedTab === tab
                      ? { color: "white" }
                      : { color: primary },
                  ]}
                >
                  {tab}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </ThemedView>

          <SectionList
            sections={sectionedData}
            renderItem={renderVerse}
            keyExtractor={(item) =>
              item.id || `${item.book_name}-${item.chapter}-${item.verse}`
            }
            renderSectionHeader={({ section: { title } }) => (
              <ThemedView
                style={[
                  styles.sectionHeader,
                  {
                    backgroundColor: surface,
                    borderBottomColor: isDark
                      ? "rgba(255,255,255,0.1)"
                      : "rgba(0,0,0,0.1)",
                  },
                ]}
              >
                <ThemedText
                  style={[styles.sectionHeaderText, { color: primary }]}
                >
                  {title}
                </ThemedText>
              </ThemedView>
            )}
            ListHeaderComponent={renderListHeader}
            ListFooterComponent={renderListFooter}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.1}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              { backgroundColor: background },
            ]}
            ListEmptyComponent={() =>
              hasSearched && !searchLoading ? (
                <ThemedView
                  style={[
                    {
                      padding: 20,
                      alignItems: "center",
                      backgroundColor: background,
                    },
                  ]}
                >
                  <ThemedText
                    style={[{ color: text, opacity: 0.7, textAlign: "center" }]}
                  >
                    {searchError
                      ? "Search failed. Please try again."
                      : "No verses found for your search."}
                  </ThemedText>
                </ThemedView>
              ) : null
            }
          />

          {/* Commentary Modal - Using our reusable component */}
          <CommentaryModal
            visible={showCommentaryModal}
            onClose={closeCommentaryModal}
            commentary={commentary}
            isLoading={commentaryLoading}
          />
        </ThemedView>
      </SafeAreaView>
    </>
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
    outlineColor: "transparent",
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
    marginHorizontal: 16,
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
  loadingContainer: {
    paddingHorizontal: 8,
  },
  loadingText: {
    fontSize: 16,
  },
  searchOptionsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchModeLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  searchModeToggle: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  searchModeText: {
    fontSize: 14,
    fontWeight: "500",
  },
  errorContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  errorText: {
    fontSize: 14,
    textAlign: "center",
  },
  resultsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  resultsText: {
    fontSize: 12,
    opacity: 0.7,
    textAlign: "center",
  },
  loadingFooter: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  translationIndicator: {
    fontSize: 12,
    fontWeight: "500",
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sectionHeaderText: {
    fontSize: 18,
    fontWeight: "600",
  },
});

export default DiscoverScreen;
