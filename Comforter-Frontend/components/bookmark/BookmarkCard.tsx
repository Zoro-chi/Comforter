import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { MaterialIcons, AntDesign, Feather } from "@expo/vector-icons";
import { Bookmark } from "@/types/bookmark";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Colors } from "@/constants/Colors";

interface BookmarkCardProps {
  bookmark: Bookmark;
  onEdit: () => void;
  onDelete: () => void;
  colors?: typeof Colors.light; // Optional with proper type
}

const BookmarkCard: React.FC<BookmarkCardProps> = ({
  bookmark,
  onEdit,
  onDelete,
  colors = Colors.light, // Default fallback
}) => {
  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case "verse":
        return "book";
      case "devotional":
        return "auto-stories";
      case "prayer":
        return "favorite";
      case "commentary":
        return "comment";
      case "study":
        return "school";
      default:
        return "bookmark";
    }
  };

  const getCategoryColor = (category?: string) => {
    // Use theme colors for better consistency
    switch (category) {
      case "verse":
        return colors.success || "#4CAF50";
      case "devotional":
        return colors.info || "#2196F3";
      case "prayer":
        return colors.warning || "#FF9800";
      case "commentary":
        return colors.accent || "#9C27B0";
      case "study":
        return colors.error || "#F44336";
      default:
        return colors.tint;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const handleShare = () => {
    // TODO: Implement share functionality
    Alert.alert("Share", "Share functionality coming soon!");
  };

  return (
    <ThemedView style={[styles.card, { borderColor: colors.border }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.categoryContainer}>
          <MaterialIcons
            name={getCategoryIcon(bookmark.category) as any}
            size={20}
            color={getCategoryColor(bookmark.category)}
          />
          <ThemedText
            style={[
              styles.category,
              { color: getCategoryColor(bookmark.category) },
            ]}
          >
            {bookmark.category || "General"}
          </ThemedText>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity onPress={handleShare} style={styles.actionButton}>
            <Feather name="share" size={18} color={colors.icon} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onEdit} style={styles.actionButton}>
            <MaterialIcons name="edit" size={18} color={colors.icon} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} style={styles.actionButton}>
            <MaterialIcons
              name="delete"
              size={18}
              color={colors.error || "#F44336"}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <ThemedText style={styles.title}>{bookmark.title}</ThemedText>

        {bookmark.reference && (
          <View style={styles.referenceContainer}>
            <MaterialIcons name="book" size={16} color={colors.tint} />
            <ThemedText style={[styles.reference, { color: colors.tint }]}>
              {bookmark.reference}
            </ThemedText>
          </View>
        )}

        {bookmark.description && (
          <ThemedText style={styles.description} numberOfLines={2}>
            {bookmark.description}
          </ThemedText>
        )}

        {bookmark.content && (
          <View
            style={[styles.contentBox, { backgroundColor: colors.surface }]}
          >
            <ThemedText style={styles.contentText} numberOfLines={3}>
              {bookmark.content}
            </ThemedText>
          </View>
        )}

        {bookmark.tags && bookmark.tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {bookmark.tags.slice(0, 3).map((tag, index) => (
              <View
                key={index}
                style={[styles.tag, { backgroundColor: colors.tint + "20" }]}
              >
                <ThemedText style={[styles.tagText, { color: colors.tint }]}>
                  #{tag}
                </ThemedText>
              </View>
            ))}
            {bookmark.tags.length > 3 && (
              <ThemedText
                style={[styles.moreTagsText, { color: colors.tabIconDefault }]}
              >
                +{bookmark.tags.length - 3} more
              </ThemedText>
            )}
          </View>
        )}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <ThemedText style={[styles.date, { color: colors.tabIconDefault }]}>
          Created {formatDate(bookmark.createdAt)}
        </ThemedText>
        {bookmark.updatedAt !== bookmark.createdAt && (
          <ThemedText style={[styles.date, { color: colors.tabIconDefault }]}>
            Updated {formatDate(bookmark.updatedAt)}
          </ThemedText>
        )}
      </View>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    paddingBottom: 8,
  },
  categoryContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  category: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionButton: {
    padding: 8,
    marginLeft: 4,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
    lineHeight: 24,
  },
  referenceContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  reference: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: "600",
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    opacity: 0.8,
  },
  contentBox: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  contentText: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: "italic",
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: 8,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "500",
  },
  moreTagsText: {
    fontSize: 12,
    fontStyle: "italic",
  },
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.05)", // Use lighter separator
  },
  date: {
    fontSize: 12,
    opacity: 0.7,
  },
});

export default BookmarkCard;
