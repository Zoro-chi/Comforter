import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
  Share,
  TextInput,
  Platform,
  ActionSheetIOS,
  Modal,
} from "react-native";
import * as Linking from "expo-linking";

let ClipboardModule: any = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  ClipboardModule = require("expo-clipboard");
} catch (e) {
  ClipboardModule = null;
}
import { Stack, useRouter } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/hooks/useToast";
import { bookmarkService } from "@/services/bookmarkService";
import {
  MaterialCommunityIcons,
  MaterialIcons,
  Ionicons,
} from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient, useQuery } from "@tanstack/react-query";

interface Bookmark {
  id: number;
  title: string;
  description?: string;
  reference?: string;
  content?: string;
  category?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export default function BookmarksScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const router = useRouter();

  const handleBackPress = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // If there's no history to go back to (e.g., direct navigation or refresh),
      // navigate to the main screen
      router.push("/(tabs)");
    }
  };
  const {
    data: bookmarks = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery<Bookmark[], Error>({
    queryKey: ["bookmarks"],
    queryFn: () => bookmarkService.getUserBookmarks(),
  });
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [bookmarkToDelete, setBookmarkToDelete] = useState<number | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [bookmarkToShare, setBookmarkToShare] = useState<Bookmark | null>(null);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayer, setSelectedPrayer] = useState<Bookmark | null>(null);

  // Filter bookmarks based on search query and category
  const filteredBookmarks = useMemo<Bookmark[]>(() => {
    let filtered: Bookmark[] = bookmarks || [];

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((bookmark: Bookmark) => {
        const inTitle = bookmark.title?.toLowerCase().includes(query);
        const inRef = bookmark.reference?.toLowerCase().includes(query);
        const inContent = bookmark.content?.toLowerCase().includes(query);
        const inDesc = bookmark.description?.toLowerCase().includes(query);
        const inTags = bookmark.tags?.some((tag: string) =>
          tag.toLowerCase().includes(query)
        );
        return Boolean(inTitle || inRef || inContent || inDesc || inTags);
      });
    }

    // Filter by category
    if (selectedCategory !== "all") {
      filtered = filtered.filter(
        (bookmark: Bookmark) => bookmark.category === selectedCategory
      );
    }

    return filtered;
  }, [bookmarks, searchQuery, selectedCategory]);

  // Get unique categories for filter
  const categories = useMemo<string[]>(() => {
    const uniqueCategories = Array.from(
      new Set(
        bookmarks
          .map((b: Bookmark) => b.category)
          .filter((c): c is string => Boolean(c))
      )
    );
    return ["all", ...uniqueCategories];
  }, [bookmarks]);

  // data is loaded via useQuery above; errors are surfaced by the hook

  const handleDeleteBookmark = (bookmarkId: number) => {
    console.log("Delete bookmark called with id:", bookmarkId);
    setBookmarkToDelete(bookmarkId);
    setShowDeleteModal(true);
  };

  const confirmDeleteBookmark = async () => {
    if (!bookmarkToDelete) return;

    console.log("Delete confirmed, calling API...");
    setShowDeleteModal(false);

    try {
      const result = await bookmarkService.deleteBookmark(bookmarkToDelete);
      console.log("Delete API result:", result);
      console.log("Invalidating React Query cache...");
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      console.log("Cache invalidated successfully");
      toast.success("Bookmark deleted successfully");
    } catch (error) {
      console.error("Error deleting bookmark:", error);
      toast.error("Failed to delete bookmark");
    } finally {
      setBookmarkToDelete(null);
    }
  };

  const cancelDeleteBookmark = () => {
    console.log("Delete cancelled");
    setShowDeleteModal(false);
    setBookmarkToDelete(null);
  };

  const handleShareBookmark = async (bookmark: Bookmark) => {
    console.log("Share bookmark called:", bookmark.id, bookmark.title);
    setBookmarkToShare(bookmark);
    setShowShareModal(true);
  };

  // Share action functions
  const shareBookmarkAsLink = async (bookmark: Bookmark) => {
    const buildScripturePath = (): string => {
      const ref = bookmark.reference || bookmark.title || "";
      const match = ref.match(/^(.+)\s+(\d+):([\d,\-\s]+)$/);
      if (match) {
        const book = match[1].trim();
        const chapter = Number(match[2]);
        const versesRaw = match[3].trim().replace(/\s+/g, "");
        return `/(tabs)/scripture?book=${encodeURIComponent(
          book
        )}&chapter=${chapter}&verses=${encodeURIComponent(versesRaw)}`;
      }

      const fallback = ref.match(/^(.+)\s+(\d+)$/);
      if (fallback) {
        const book = fallback[1].trim();
        const chapter = Number(fallback[2]);
        return `/(tabs)/scripture?book=${encodeURIComponent(
          book
        )}&chapter=${chapter}`;
      }

      return `/(tabs)/scripture`;
    };

    const path = buildScripturePath();
    const url = Linking.createURL(path);

    try {
      const message = bookmark.content
        ? `${bookmark.reference || bookmark.title}\n\n${bookmark.content}`
        : bookmark.reference || bookmark.title || "";

      const sharePayload: any = {
        title: bookmark.reference || bookmark.title,
      };

      // On Android the message should include the URL; on iOS url can be separate
      if (Platform.OS === "android") {
        sharePayload.message = `${message}\n\nOpen in Comforter: ${url}`;
      } else {
        sharePayload.message = message;
        sharePayload.url = url;
      }

      const res = await Share.share(sharePayload);
      if (res.action === Share.sharedAction) {
        toast.success("Bookmark shared");
      }
    } catch (error) {
      console.error("Error sharing link:", error);
      toast.error("Failed to share bookmark");
    }
    setShowShareModal(false);
  };

  const shareBookmarkAsText = async (bookmark: Bookmark) => {
    try {
      const message = bookmark.content
        ? `${bookmark.reference || bookmark.title}\n\n${
            bookmark.content
          }\n\nShared from Comforter App`
        : `${
            bookmark.reference || bookmark.title
          }\n\nShared from Comforter App`;
      const res = await Share.share({
        message,
        title: bookmark.reference || bookmark.title,
      });
      if (res.action === Share.sharedAction) {
        toast.success("Bookmark shared");
      }
    } catch (error) {
      console.error("Error sharing text:", error);
      toast.error("Failed to share bookmark");
    }
    setShowShareModal(false);
  };

  const copyBookmarkLink = async (bookmark: Bookmark) => {
    const buildScripturePath = (): string => {
      const ref = bookmark.reference || bookmark.title || "";
      const match = ref.match(/^(.+)\s+(\d+):([\d,\-\s]+)$/);
      if (match) {
        const book = match[1].trim();
        const chapter = Number(match[2]);
        const versesRaw = match[3].trim().replace(/\s+/g, "");
        return `/(tabs)/scripture?book=${encodeURIComponent(
          book
        )}&chapter=${chapter}&verses=${encodeURIComponent(versesRaw)}`;
      }

      const fallback = ref.match(/^(.+)\s+(\d+)$/);
      if (fallback) {
        const book = fallback[1].trim();
        const chapter = Number(fallback[2]);
        return `/(tabs)/scripture?book=${encodeURIComponent(
          book
        )}&chapter=${chapter}`;
      }

      return `/(tabs)/scripture`;
    };

    const path = buildScripturePath();
    const url = Linking.createURL(path);

    try {
      if (ClipboardModule?.setStringAsync) {
        await ClipboardModule.setStringAsync(url);
      } else if (
        typeof navigator !== "undefined" &&
        navigator.clipboard?.writeText
      ) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error("No clipboard available");
      }
      toast.success("Link copied to clipboard");
    } catch (e) {
      console.error("Clipboard error:", e);
      toast.error("Failed to copy link");
    }
    setShowShareModal(false);
  };

  // Open bookmark in Scripture screen by parsing reference (e.g. "Genesis 1:2-4")
  const openBookmarkInScripture = (bookmark: Bookmark) => {
    // Check if this is a prayer bookmark - show in modal instead
    if (bookmark.category === "prayer") {
      openPrayerModal(bookmark);
      return;
    }

    // Prefer explicit reference field; fallback to title
    const ref = bookmark.reference || bookmark.title || "";

    // Basic parser: <Book> <Chapter>:<verse(s)>
    // Examples: "Genesis 1:2", "Genesis 1:2-4", "Genesis 1:2,4,6"
    const match = ref.match(/^(.+)\s+(\d+):([\d,\-\s]+)$/);
    if (match) {
      const book = match[1].trim();
      const chapter = Number(match[2]);
      const versesRaw = match[3].trim().replace(/\s+/g, "");

      // Normalize verses into comma-separated form for the param
      // Keep ranges like 2-4 intact; but convert spaces
      const versesParam = versesRaw;

      // Navigate to scripture with params
      router.push(
        `/(tabs)/scripture?book=${encodeURIComponent(
          book
        )}&chapter=${chapter}&verses=${encodeURIComponent(versesParam)}`
      );
      return;
    }

    // Fallback: open scripture without specific verses, try to extract book/chapter
    const fallback = ref.match(/^(.+)\s+(\d+)$/);
    if (fallback) {
      const book = fallback[1].trim();
      const chapter = Number(fallback[2]);
      router.push(
        `/(tabs)/scripture?book=${encodeURIComponent(book)}&chapter=${chapter}`
      );
      return;
    }

    // Default: just open scripture
    router.push(`/(tabs)/scripture`);
  };

  // Prayer modal functions
  const openPrayerModal = (prayer: Bookmark) => {
    setSelectedPrayer(prayer);
    setShowPrayerModal(true);
  };

  const closePrayerModal = () => {
    setSelectedPrayer(null);
    setShowPrayerModal(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } catch (e) {
      console.error("Refresh failed:", e);
    } finally {
      setRefreshing(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      flex: 1,
      paddingHorizontal: 16,
    },
    searchContainer: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 8,
    },
    searchInputContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: 12,
      marginBottom: 12,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 8,
      color: colors.text,
      fontSize: 16,
    },
    filterContainer: {
      flexDirection: "row",
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      fontSize: 14,
      color: colors.text,
      textTransform: "capitalize",
    },
    filterChipTextActive: {
      color: "white",
    },
    emptyState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 32,
    },
    emptyIcon: {
      marginBottom: 16,
    },
    emptyTitle: {
      fontSize: 20,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 8,
      textAlign: "center",
    },
    emptyDescription: {
      fontSize: 16,
      color: colors.secondary,
      textAlign: "center",
      lineHeight: 24,
    },
    bookmarkItem: {
      backgroundColor: colors.surface,
      padding: 16,
      marginVertical: 8,
      borderRadius: 12,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    bookmarkHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 8,
    },
    bookmarkTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.text,
      flex: 1,
      marginRight: 8,
    },
    bookmarkTitleContainer: {
      flex: 1,
      marginRight: 8,
    },
    deleteButton: {
      padding: 4,
    },
    bookmarkActions: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
    },
    actionButton: {
      padding: 8,
      borderRadius: 8,
      minWidth: 44,
      minHeight: 44,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.surface,
    },
    bookmarkContent: {
      fontSize: 14,
      color: colors.secondary,
      lineHeight: 20,
      marginBottom: 8,
    },
    bookmarkMeta: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    categoryTag: {
      backgroundColor: colors.primary + "20",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginRight: 8,
    },
    categoryText: {
      fontSize: 12,
      color: colors.primary,
      fontWeight: "500",
    },
    bookmarkDate: {
      fontSize: 12,
      color: colors.secondary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.85)",
      justifyContent: "center",
      alignItems: "center",
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 24,
      margin: 20,
      maxWidth: 400,
      width: "90%",
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 12,
    },
    modalMessage: {
      fontSize: 16,
      color: colors.secondary,
      marginBottom: 24,
      lineHeight: 22,
    },
    modalButtons: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 12,
    },
    modalButton: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
      minWidth: 80,
      alignItems: "center",
    },
    cancelButton: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelButtonText: {
      color: colors.text,
      fontWeight: "500",
    },
    modalDeleteButton: {
      backgroundColor: "#dc3545",
    },
    modalDeleteButtonText: {
      color: "#ffffff",
      fontWeight: "500",
    },
    shareModalButtons: {
      flexDirection: "column",
      gap: 12,
      marginBottom: 20,
    },
    shareOption: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      backgroundColor: colors.background,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    shareOptionText: {
      fontSize: 16,
      color: colors.text,
      fontWeight: "500",
    },
    prayerContent: {
      fontSize: 16,
      lineHeight: 24,
      marginBottom: 16,
    },
    prayerPromptContainer: {
      marginTop: 16,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: colors.secondary + "30",
    },
    prayerPromptLabel: {
      fontSize: 14,
      fontWeight: "600",
      marginBottom: 8,
    },
    prayerPrompt: {
      fontSize: 14,
      lineHeight: 20,
      fontStyle: "italic",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
    backButton: {
      padding: 8,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: "600",
      flex: 1,
      textAlign: "center",
      marginHorizontal: 16,
    },
    headerButtonPlaceholder: {
      width: 40,
    },
  });

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Bookmarks
          </Text>
          <View style={styles.headerButtonPlaceholder} />
        </View>
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Loading bookmarks...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Bookmarks
        </Text>
        <View style={styles.headerButtonPlaceholder} />
      </View>

      {/* Search and Filter Section */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={colors.secondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search bookmarks..."
            placeholderTextColor={colors.secondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons
                name="close-circle"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContainer}
        >
          {categories.map((category) => (
            <TouchableOpacity
              key={category}
              style={[
                styles.filterChip,
                selectedCategory === category && styles.filterChipActive,
              ]}
              onPress={() => setSelectedCategory(category || "all")}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selectedCategory === category && styles.filterChipTextActive,
                ]}
              >
                {category === "all" ? "All" : category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {filteredBookmarks.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons
            name="bookmark-outline"
            size={64}
            color={colors.secondary}
            style={styles.emptyIcon}
          />
          <Text style={styles.emptyTitle}>
            {searchQuery || selectedCategory !== "all"
              ? "No Results Found"
              : "No Bookmarks Yet"}
          </Text>
          <Text style={styles.emptyDescription}>
            {searchQuery || selectedCategory !== "all"
              ? "Try adjusting your search or filter criteria."
              : "Save verses and other content from the Scripture tab to see them here."}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        >
          {filteredBookmarks.map((bookmark) => (
            <View key={bookmark.id} style={styles.bookmarkItem}>
              <View style={styles.bookmarkHeader}>
                <TouchableOpacity
                  style={styles.bookmarkTitleContainer}
                  onPress={() => openBookmarkInScripture(bookmark)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.bookmarkTitle}>
                    {bookmark.reference || bookmark.title}
                  </Text>
                </TouchableOpacity>
                <View style={styles.bookmarkActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleShareBookmark(bookmark)}
                  >
                    <MaterialIcons
                      name="share"
                      size={20}
                      color={colors.secondary}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDeleteBookmark(bookmark.id)}
                  >
                    <MaterialIcons
                      name="delete-outline"
                      size={20}
                      color={colors.secondary}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {bookmark.content && (
                <TouchableOpacity
                  onPress={() => openBookmarkInScripture(bookmark)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.bookmarkContent} numberOfLines={3}>
                    {bookmark.content}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.bookmarkMeta}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  {bookmark.category && (
                    <View style={styles.categoryTag}>
                      <Text style={styles.categoryText}>
                        {bookmark.category}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.bookmarkDate}>
                  {new Date(bookmark.createdAt).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        transparent={true}
        animationType="fade"
        onRequestClose={cancelDeleteBookmark}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Delete Bookmark</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to delete this bookmark? This action cannot
              be undone.
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={cancelDeleteBookmark}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalDeleteButton]}
                onPress={confirmDeleteBookmark}
              >
                <Text style={styles.modalDeleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Share Modal */}
      <Modal
        visible={showShareModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowShareModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Share Bookmark</Text>
            <Text style={styles.modalMessage}>
              {bookmarkToShare?.reference || bookmarkToShare?.title}
            </Text>
            <View style={styles.shareModalButtons}>
              <TouchableOpacity
                style={styles.shareOption}
                onPress={() =>
                  bookmarkToShare && shareBookmarkAsLink(bookmarkToShare)
                }
              >
                <Ionicons name="link-outline" size={24} color="#007AFF" />
                <Text style={styles.shareOptionText}>Share Link</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.shareOption}
                onPress={() =>
                  bookmarkToShare && shareBookmarkAsText(bookmarkToShare)
                }
              >
                <Ionicons name="text-outline" size={24} color="#007AFF" />
                <Text style={styles.shareOptionText}>Share Text</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.shareOption}
                onPress={() =>
                  bookmarkToShare && copyBookmarkLink(bookmarkToShare)
                }
              >
                <Ionicons name="copy-outline" size={24} color="#007AFF" />
                <Text style={styles.shareOptionText}>Copy Link</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => setShowShareModal(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Prayer Details Modal */}
      <Modal
        visible={showPrayerModal}
        transparent={true}
        animationType="fade"
        onRequestClose={closePrayerModal}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.surface, maxHeight: "80%" },
            ]}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text
                style={[
                  styles.modalTitle,
                  {
                    color: colors.text,
                    flex: 1,
                    marginBottom: 0,
                    marginRight: 16,
                  },
                ]}
              >
                {selectedPrayer?.title}
              </Text>
              <TouchableOpacity onPress={closePrayerModal}>
                <MaterialIcons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.prayerContent, { color: colors.text }]}>
                {selectedPrayer?.content}
              </Text>
              {selectedPrayer?.description && (
                <View style={styles.prayerPromptContainer}>
                  <Text
                    style={[
                      styles.prayerPromptLabel,
                      { color: colors.secondary },
                    ]}
                  >
                    Prayer Prompt:
                  </Text>
                  <Text
                    style={[styles.prayerPrompt, { color: colors.secondary }]}
                  >
                    {selectedPrayer.description}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
