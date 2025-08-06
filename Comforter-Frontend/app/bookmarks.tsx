import AddBookmarkModal from "@/components/bookmark/AddBookmarkModal";
import BookmarkCard from "@/components/bookmark/BookmarkCard";
import BookmarkFilters from "@/components/bookmark/BookmarkFilters";
import EditBookmarkModal from "@/components/bookmark/EditBookmarkModal";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { useTheme } from "@/contexts/ThemeContext";
import { bookmarkService } from "@/services";
import { Bookmark, BookmarkSearchFilters } from "@/types/bookmark";
import { AntDesign, Feather, MaterialIcons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function BookmarksScreen() {
  const { colors } = useTheme();

  // State management
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [filteredBookmarks, setFilteredBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedBookmark, setSelectedBookmark] = useState<Bookmark | null>(
    null
  );
  const [filters, setFilters] = useState<BookmarkSearchFilters>({});

  // Load bookmarks on component mount
  useEffect(() => {
    loadBookmarks();
  }, []);

  // Filter bookmarks when search term or filters change
  useEffect(() => {
    applyFilters();
  }, [bookmarks, searchTerm, filters]);

  const loadBookmarks = async () => {
    try {
      setLoading(true);
      const userBookmarks = await bookmarkService.getUserBookmarks();
      setBookmarks(
        userBookmarks.map((bookmark) => ({
          ...bookmark,
          userId:
            typeof bookmark.userId === "string"
              ? Number(bookmark.userId)
              : bookmark.userId,
        }))
      );
    } catch (error) {
      console.error("Error loading bookmarks:", error);
      Alert.alert("Error", "Failed to load bookmarks. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBookmarks();
    setRefreshing(false);
  }, []);

  const applyFilters = () => {
    let filtered = [...bookmarks];

    // Apply search term filter
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter(
        (bookmark) =>
          bookmark.title.toLowerCase().includes(term) ||
          bookmark.description?.toLowerCase().includes(term) ||
          bookmark.content?.toLowerCase().includes(term) ||
          bookmark.reference?.toLowerCase().includes(term) ||
          bookmark.tags?.some((tag) => tag.toLowerCase().includes(term))
      );
    }

    // Apply category filter
    if (filters.category) {
      filtered = filtered.filter(
        (bookmark) => bookmark.category === filters.category
      );
    }

    // Apply tag filters
    if (filters.tags && filters.tags.length > 0) {
      filtered = filtered.filter((bookmark) =>
        bookmark.tags?.some((tag) => filters.tags!.includes(tag))
      );
    }

    setFilteredBookmarks(filtered);
  };

  const handleAddBookmark = async (bookmarkData: any) => {
    try {
      const newBookmarkRaw = await bookmarkService.createBookmark(bookmarkData);
      const newBookmark: Bookmark = {
        ...newBookmarkRaw,
        userId:
          typeof newBookmarkRaw.userId === "string"
            ? Number(newBookmarkRaw.userId)
            : newBookmarkRaw.userId,
      };
      setBookmarks((prev) => [newBookmark, ...prev]);
      setShowAddModal(false);
      Alert.alert("Success", "Bookmark added successfully!");
    } catch (error) {
      console.error("Error adding bookmark:", error);
      Alert.alert("Error", "Failed to add bookmark. Please try again.");
    }
  };

  const handleEditBookmark = async (bookmarkData: any) => {
    if (!selectedBookmark) return;

    try {
      const updatedBookmarkRaw = await bookmarkService.updateBookmark(
        selectedBookmark.id,
        bookmarkData
      );
      const updatedBookmark: Bookmark = {
        ...updatedBookmarkRaw,
        userId:
          typeof updatedBookmarkRaw.userId === "string"
            ? Number(updatedBookmarkRaw.userId)
            : updatedBookmarkRaw.userId,
      };
      setBookmarks((prev) =>
        prev.map((bookmark) =>
          bookmark.id === selectedBookmark.id ? updatedBookmark : bookmark
        )
      );
      setShowEditModal(false);
      setSelectedBookmark(null);
      Alert.alert("Success", "Bookmark updated successfully!");
    } catch (error) {
      console.error("Error updating bookmark:", error);
      Alert.alert("Error", "Failed to update bookmark. Please try again.");
    }
  };

  const handleDeleteBookmark = async (bookmarkId: number) => {
    Alert.alert(
      "Delete Bookmark",
      "Are you sure you want to delete this bookmark?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await bookmarkService.deleteBookmark(bookmarkId);
              setBookmarks((prev) =>
                prev.filter((bookmark) => bookmark.id !== bookmarkId)
              );
              Alert.alert("Success", "Bookmark deleted successfully!");
            } catch (error) {
              console.error("Error deleting bookmark:", error);
              Alert.alert(
                "Error",
                "Failed to delete bookmark. Please try again."
              );
            }
          },
        },
      ]
    );
  };

  const openEditModal = (bookmark: Bookmark) => {
    setSelectedBookmark(bookmark);
    setShowEditModal(true);
  };

  const renderBookmarkItem = ({ item }: { item: Bookmark }) => (
    <BookmarkCard
      bookmark={item}
      onEdit={() => openEditModal(item)}
      onDelete={() => handleDeleteBookmark(item.id)}
      colors={colors}
    />
  );

  const renderHeader = () => (
    <View style={styles.header}>
      {/* Search Bar */}
      <View
        style={[
          styles.searchContainer,
          { backgroundColor: colors.background, borderColor: colors.border },
        ]}
      >
        <Feather
          name="search"
          size={20}
          color={colors.icon}
          style={styles.searchIcon}
        />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search bookmarks..."
          placeholderTextColor={colors.tabIconDefault}
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
        {searchTerm.length > 0 && (
          <TouchableOpacity onPress={() => setSearchTerm("")}>
            <AntDesign name="close" size={20} color={colors.icon} />
          </TouchableOpacity>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.tint }]}
          onPress={() => setShowFilters(true)}
        >
          <MaterialIcons name="filter-list" size={20} color="white" />
          <ThemedText style={[styles.actionButtonText, { color: "white" }]}>
            Filter
          </ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.tint }]}
          onPress={() => setShowAddModal(true)}
        >
          <AntDesign name="plus" size={20} color="white" />
          <ThemedText style={[styles.actionButtonText, { color: "white" }]}>
            Add
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Results Count */}
      <ThemedText style={styles.resultsCount}>
        {filteredBookmarks.length} bookmark
        {filteredBookmarks.length !== 1 ? "s" : ""}
        {searchTerm ||
        filters.category ||
        (filters.tags && filters.tags.length > 0)
          ? " found"
          : ""}
      </ThemedText>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <MaterialIcons
        name="bookmark-border"
        size={64}
        color={colors.tabIconDefault}
      />
      <ThemedText style={styles.emptyTitle}>No Bookmarks Yet</ThemedText>
      <ThemedText style={styles.emptySubtitle}>
        Start saving your favorite verses, devotionals, and prayers
      </ThemedText>
      <TouchableOpacity
        style={[styles.emptyButton, { backgroundColor: colors.tint }]}
        onPress={() => setShowAddModal(true)}
      >
        <ThemedText style={[styles.emptyButtonText, { color: "white" }]}>
          Add Your First Bookmark
        </ThemedText>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.content, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={styles.titleContainer}>
          <ThemedText style={styles.title}>My Bookmarks</ThemedText>
        </View>

        {/* Bookmarks List */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ThemedText>Loading bookmarks...</ThemedText>
          </View>
        ) : filteredBookmarks.length === 0 ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {renderHeader()}
            {renderEmptyState()}
          </ScrollView>
        ) : (
          <FlatList
            data={filteredBookmarks}
            renderItem={renderBookmarkItem}
            keyExtractor={(item) => item.id.toString()}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            ListHeaderComponent={renderHeader}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Add Bookmark Modal */}
      <AddBookmarkModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSave={handleAddBookmark}
        colors={colors}
      />

      {/* Edit Bookmark Modal */}
      <EditBookmarkModal
        visible={showEditModal}
        bookmark={selectedBookmark}
        onClose={() => {
          setShowEditModal(false);
          setSelectedBookmark(null);
        }}
        onSave={handleEditBookmark}
        colors={colors}
      />

      {/* Filters Modal */}
      <BookmarkFilters
        visible={showFilters}
        filters={filters}
        onClose={() => setShowFilters(false)}
        onApplyFilters={(newFilters: BookmarkSearchFilters) => {
          setFilters(newFilters);
          setShowFilters(false);
        }}
        colors={colors}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  titleContainer: {
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
  },
  header: {
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    flex: 0.48,
    justifyContent: "center",
  },
  actionButtonText: {
    fontWeight: "600",
    marginLeft: 8,
  },
  resultsCount: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    flexGrow: 1,
  },
  listContainer: {
    paddingBottom: 20,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingTop: 60,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: "center",
    opacity: 0.7,
    marginBottom: 32,
    lineHeight: 24,
  },
  emptyButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    fontWeight: "600",
    fontSize: 16,
  },
});
