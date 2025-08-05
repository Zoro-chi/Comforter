import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { useTheme } from "@/contexts/ThemeContext";
import { getSavedPrayers } from "@/services/prayerService";
import { Feather, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface SavedVerse {
  num: number;
  text: string;
  book: string;
  chapter: number;
  savedAt?: string;
}

export default function PrayersScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [savedVerses, setSavedVerses] = useState<SavedVerse[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState<SavedVerse | null>(null);

  // Load saved prayers
  const loadPrayers = async () => {
    try {
      const prayers = await getSavedPrayers();
      setSavedVerses(prayers);
    } catch (error) {
      console.error("Error loading prayers:", error);
    }
  };

  useEffect(() => {
    loadPrayers();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPrayers();
    setRefreshing(false);
  };

  const handleRemoveVerse = async (index: number) => {
    Alert.alert(
      "Remove from Prayers",
      "Are you sure you want to remove this verse from your prayers?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              const updatedVerses = savedVerses.filter((_, i) => i !== index);
              await AsyncStorage.setItem(
                "saved_prayers",
                JSON.stringify(updatedVerses)
              );
              setSavedVerses(updatedVerses);
            } catch (error) {
              Alert.alert("Error", "Could not remove verse");
            }
          },
        },
      ]
    );
  };

  const handleShareVerse = async (verse: SavedVerse) => {
    try {
      const shareText = `"${verse.text}" - ${verse.book} ${verse.chapter}:${verse.num}`;
      await Share.share({
        message: shareText,
        title: "Scripture Verse",
      });
    } catch (error) {
      console.error("Error sharing verse:", error);
    }
  };

  const renderVerse = ({
    item,
    index,
  }: {
    item: SavedVerse;
    index: number;
  }) => (
    <ThemedView
      style={[
        styles.verseCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.verseHeader}>
        <View style={styles.verseReference}>
          <View style={[styles.bookIcon, { backgroundColor: colors.primary }]}>
            <Feather name="book-open" size={18} color="white" />
          </View>
          <View style={styles.verseInfo}>
            <ThemedText
              type="defaultSemiBold"
              style={[styles.verseTitle, { color: colors.text }]}
            >
              {item.book} {item.chapter}:{item.num}
            </ThemedText>
            <ThemedText style={[styles.verseDate, { color: colors.secondary }]}>
              Saved to prayers
            </ThemedText>
          </View>
        </View>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() =>
            setSelectedVerse(selectedVerse?.num === item.num ? null : item)
          }
        >
          <Ionicons
            name="ellipsis-vertical"
            size={20}
            color={colors.secondary}
          />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.verseContentContainer,
          { backgroundColor: colors.surface },
        ]}
      >
        <View style={[styles.quoteBorder, { borderLeftColor: colors.primary }]}>
          <ThemedText style={[styles.verseText, { color: colors.text }]}>
            "{item.text}"
          </ThemedText>
        </View>
      </View>

      {selectedVerse?.num === item.num && (
        <View style={styles.verseActions}>
          <TouchableOpacity
            style={[styles.actionButton, { borderColor: colors.primary }]}
            onPress={() => handleShareVerse(item)}
          >
            <Feather name="share" size={16} color={colors.primary} />
            <ThemedText style={[styles.actionText, { color: colors.primary }]}>
              Share
            </ThemedText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { borderColor: "#E11D48" }]}
            onPress={() => handleRemoveVerse(index)}
          >
            <Feather name="trash-2" size={16} color="#E11D48" />
            <ThemedText style={[styles.actionText, { color: "#E11D48" }]}>
              Remove
            </ThemedText>
          </TouchableOpacity>
        </View>
      )}
    </ThemedView>
  );

  const EmptyState = () => (
    <ThemedView
      style={[styles.emptyContainer, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.emptyIcon,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 2,
          },
        ]}
      >
        <Feather name="bookmark" size={48} color={colors.primary} />
      </View>
      <ThemedText
        type="subtitle"
        style={[styles.emptyTitle, { color: colors.primary }]}
      >
        No Saved Prayers Yet
      </ThemedText>
      <ThemedText style={[styles.emptySubtitle, { color: colors.text }]}>
        Your highlighted and saved verses will appear here to guide your prayers
        and meditation.
      </ThemedText>
      <TouchableOpacity
        style={[
          styles.discoverButton,
          {
            backgroundColor: colors.primary,
            borderColor: colors.border,
            borderWidth: 1,
          },
        ]}
        onPress={() => router.push("/(tabs)/discover")}
      >
        <Feather
          name="search"
          size={18}
          color={colors.background === "#1a1a2e" ? "#fff" : colors.surface}
        />
        <ThemedText
          style={[
            styles.discoverButtonText,
            {
              color: colors.background === "#1a1a2e" ? "#fff" : colors.surface,
            },
          ]}
        >
          Discover Verses
        </ThemedText>
      </TouchableOpacity>
    </ThemedView>
  );

  return (
    <ThemedView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 16, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerLeft}>
            <View
              style={[styles.headerIcon, { backgroundColor: colors.primary }]}
            >
              <Feather name="heart" size={24} color="white" />
            </View>
            <View>
              <ThemedText
                type="title"
                style={[styles.headerTitle, { color: colors.text }]}
              >
                My Prayers
              </ThemedText>
              <ThemedText
                style={[styles.headerSubtitle, { color: colors.secondary }]}
              >
                {savedVerses.length} saved verse
                {savedVerses.length !== 1 ? "s" : ""}
              </ThemedText>
            </View>
          </View>
        </View>
      </View>

      {/* Content */}
      {savedVerses.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          data={savedVerses}
          renderItem={renderVerse}
          keyExtractor={(item, index) =>
            `${item.book}-${item.chapter}-${item.num}-${index}`
          }
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Floating Action Button */}
      {savedVerses.length > 0 && (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/(tabs)/discover")}
        >
          <Feather name="plus" size={24} color="white" />
        </TouchableOpacity>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    opacity: 0.8,
  },
  settingsButton: {
    padding: 8,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  verseCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  verseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  verseReference: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  bookIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  verseInfo: {
    flex: 1,
  },
  verseTitle: {
    fontSize: 16,
    marginBottom: 2,
  },
  verseDate: {
    fontSize: 12,
    opacity: 0.7,
  },
  menuButton: {
    padding: 4,
  },
  verseContentContainer: {
    marginVertical: 8,
  },
  quoteBorder: {
    borderLeftWidth: 4,
    paddingLeft: 16,
  },
  verseText: {
    fontSize: 16,
    lineHeight: 24,
    fontStyle: "italic",
  },
  verseActions: {
    flexDirection: "row",
    marginTop: 12,
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: "white",
  },
  actionText: {
    fontSize: 13,
    fontWeight: "500",
    marginLeft: 6,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 32,
    opacity: 0.8,
  },
  discoverButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  discoverButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
});
