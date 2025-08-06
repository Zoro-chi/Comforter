import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons, AntDesign } from "@expo/vector-icons";
import { BookmarkSearchFilters, BookmarkCategory } from "@/types/bookmark";
import { ThemedText } from "@/components/ThemedText";
import { Colors } from "@/constants/Colors";

interface BookmarkFiltersProps {
  visible: boolean;
  filters: BookmarkSearchFilters;
  onClose: () => void;
  onApplyFilters: (filters: BookmarkSearchFilters) => void;
  colors?: typeof Colors.light; // Optional with proper type
}

const categories: { value: BookmarkCategory; label: string; icon: string }[] = [
  { value: "verse", label: "Bible Verse", icon: "book" },
  { value: "devotional", label: "Devotional", icon: "auto-stories" },
  { value: "prayer", label: "Prayer", icon: "favorite" },
  { value: "commentary", label: "Commentary", icon: "comment" },
  { value: "study", label: "Study", icon: "school" },
  { value: "general", label: "General", icon: "bookmark" },
];

const commonTags = [
  "faith",
  "hope",
  "love",
  "prayer",
  "worship",
  "salvation",
  "peace",
  "joy",
  "strength",
  "guidance",
  "healing",
  "forgiveness",
  "wisdom",
  "gratitude",
  "devotion",
  "scripture",
  "blessing",
  "grace",
];

const BookmarkFilters: React.FC<BookmarkFiltersProps> = ({
  visible,
  filters,
  onClose,
  onApplyFilters,
  colors = Colors.light, // Default fallback
}) => {
  const [selectedCategory, setSelectedCategory] = useState<
    BookmarkCategory | undefined
  >(filters.category);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    filters.tags || []
  );

  // Update local state when filters prop changes
  useEffect(() => {
    setSelectedCategory(filters.category);
    setSelectedTags(filters.tags || []);
  }, [filters]);

  const handleApplyFilters = () => {
    const newFilters: BookmarkSearchFilters = {
      category: selectedCategory,
      tags: selectedTags.length > 0 ? selectedTags : undefined,
    };
    onApplyFilters(newFilters);
  };

  const handleClearFilters = () => {
    setSelectedCategory(undefined);
    setSelectedTags([]);
    onApplyFilters({});
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const hasActiveFilters = selectedCategory || selectedTags.length > 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <AntDesign name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Filter Bookmarks</ThemedText>
          <TouchableOpacity
            onPress={handleClearFilters}
            disabled={!hasActiveFilters}
          >
            <Text
              style={[
                styles.clearButton,
                {
                  color: hasActiveFilters ? colors.tint : colors.tabIconDefault,
                  opacity: hasActiveFilters ? 1 : 0.5,
                },
              ]}
            >
              Clear
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Category Filter */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Category
            </Text>
            <Text
              style={[styles.sectionSubtitle, { color: colors.tabIconDefault }]}
            >
              Filter by bookmark category
            </Text>

            <View style={styles.categoryGrid}>
              {categories.map((category) => {
                const isSelected = selectedCategory === category.value;
                return (
                  <TouchableOpacity
                    key={category.value}
                    style={[
                      styles.categoryCard,
                      {
                        backgroundColor: isSelected
                          ? colors.tint
                          : colors.surface,
                        borderColor: isSelected ? colors.tint : colors.border,
                      },
                    ]}
                    onPress={() =>
                      setSelectedCategory(
                        isSelected ? undefined : category.value
                      )
                    }
                  >
                    <MaterialIcons
                      name={category.icon as any}
                      size={24}
                      color={isSelected ? "white" : colors.icon}
                    />
                    <Text
                      style={[
                        styles.categoryCardText,
                        { color: isSelected ? "white" : colors.text },
                      ]}
                    >
                      {category.label}
                    </Text>
                    {isSelected && (
                      <View style={styles.selectedIndicator}>
                        <AntDesign name="check" size={16} color="white" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Tags Filter */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Tags
            </Text>
            <Text
              style={[styles.sectionSubtitle, { color: colors.tabIconDefault }]}
            >
              Filter by common tags (select multiple)
            </Text>

            <View style={styles.tagsContainer}>
              {commonTags.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <TouchableOpacity
                    key={tag}
                    style={[
                      styles.tagChip,
                      {
                        backgroundColor: isSelected
                          ? colors.tint + "20"
                          : colors.surface,
                        borderColor: isSelected ? colors.tint : colors.border,
                      },
                    ]}
                    onPress={() => toggleTag(tag)}
                  >
                    <Text
                      style={[
                        styles.tagChipText,
                        { color: isSelected ? colors.tint : colors.text },
                      ]}
                    >
                      #{tag}
                    </Text>
                    {isSelected && (
                      <AntDesign
                        name="check"
                        size={12}
                        color={colors.tint}
                        style={styles.tagCheck}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Filter Summary */}
          {hasActiveFilters && (
            <View
              style={[
                styles.section,
                styles.summarySection,
                { backgroundColor: colors.surface },
              ]}
            >
              <Text style={[styles.summaryTitle, { color: colors.text }]}>
                Active Filters
              </Text>

              {selectedCategory && (
                <View style={styles.summaryItem}>
                  <MaterialIcons
                    name="category"
                    size={16}
                    color={colors.tint}
                  />
                  <Text style={[styles.summaryText, { color: colors.text }]}>
                    Category:{" "}
                    {
                      categories.find((c) => c.value === selectedCategory)
                        ?.label
                    }
                  </Text>
                </View>
              )}

              {selectedTags.length > 0 && (
                <View style={styles.summaryItem}>
                  <MaterialIcons
                    name="local-offer"
                    size={16}
                    color={colors.tint}
                  />
                  <Text style={[styles.summaryText, { color: colors.text }]}>
                    Tags: {selectedTags.join(", ")}
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.applyButton, { backgroundColor: colors.tint }]}
            onPress={handleApplyFilters}
          >
            <Text style={styles.applyButtonText}>
              Apply Filters
              {hasActiveFilters &&
                ` (${(selectedCategory ? 1 : 0) + selectedTags.length})`}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  clearButton: {
    fontSize: 16,
    fontWeight: "600",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    marginBottom: 16,
    lineHeight: 20,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -6,
  },
  categoryCard: {
    width: "48%",
    marginHorizontal: "1%",
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    position: "relative",
  },
  categoryCardText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
  },
  selectedIndicator: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.3)", // Slightly more visible
    justifyContent: "center",
    alignItems: "center",
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
  },
  tagChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    margin: 4,
  },
  tagChipText: {
    fontSize: 14,
    fontWeight: "500",
  },
  tagCheck: {
    marginLeft: 6,
  },
  summarySection: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 12,
  },
  summaryItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  summaryText: {
    marginLeft: 8,
    fontSize: 14,
    flex: 1,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  applyButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  applyButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
});

export default BookmarkFilters;
