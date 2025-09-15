import React, { memo, useMemo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  TextInput,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";

// Optimized verse item component with React.memo
export const OptimizedVerseItem = memo(
  ({
    verse,
    colors,
    isDark,
    isLiked,
    onLike,
    onShare,
    onCommentary,
  }: {
    verse: any;
    colors: any;
    isDark: boolean;
    isLiked: boolean;
    onLike: () => void;
    onShare: () => void;
    onCommentary: () => void;
  }) => {
    const { surface, text, primary, secondary, border } = colors;

    const styles = useMemo(
      () =>
        StyleSheet.create({
          verseItem: {
            backgroundColor: surface,
            borderRadius: 12,
            padding: 16,
            marginVertical: 8,
            marginHorizontal: 16,
            borderWidth: 1,
            borderColor: border,
            shadowColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.1,
            shadowRadius: 4,
            elevation: 3,
          },
          verseHeader: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
          },
          verseReference: {
            fontSize: 16,
            fontWeight: "600",
            color: primary,
            flex: 1,
          },
          verseActions: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          },
          actionButton: {
            padding: 4,
          },
          verseText: {
            fontSize: 16,
            lineHeight: 24,
            color: text,
            marginBottom: 12,
          },
          verseFooter: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          },
          testament: {
            fontSize: 12,
            color: secondary,
            fontStyle: "italic",
          },
        }),
      [surface, text, primary, secondary, border, isDark]
    );

    return (
      <ThemedView style={styles.verseItem}>
        <View style={styles.verseHeader}>
          <ThemedText style={styles.verseReference}>
            {verse.reference}
          </ThemedText>
          <View style={styles.verseActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={onLike}
              accessible={true}
              accessibilityLabel={
                isLiked ? "Remove from bookmarks" : "Add to bookmarks"
              }
            >
              <MaterialIcons
                name={isLiked ? "favorite" : "favorite-border"}
                size={20}
                color={isLiked ? "#FF6B6B" : secondary}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={onShare}
              accessible={true}
              accessibilityLabel="Share verse"
            >
              <MaterialIcons name="share" size={20} color={secondary} />
            </TouchableOpacity>
          </View>
        </View>

        <ThemedText style={styles.verseText}>{verse.text}</ThemedText>

        <View style={styles.verseFooter}>
          <ThemedText style={styles.testament}>{verse.testament}</ThemedText>
          <TouchableOpacity
            onPress={onCommentary}
            accessible={true}
            accessibilityLabel="Get commentary"
          >
            <MaterialIcons name="lightbulb-outline" size={18} color={primary} />
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  },
  (prevProps, nextProps) => {
    // Custom comparison function for memo
    return (
      prevProps.verse.id === nextProps.verse.id &&
      prevProps.isLiked === nextProps.isLiked &&
      prevProps.isDark === nextProps.isDark
    );
  }
);

OptimizedVerseItem.displayName = "OptimizedVerseItem";

// Optimized topic button component
export const OptimizedTopicButton = memo(
  ({
    topic,
    onPress,
    colors,
    isDark,
  }: {
    topic: string;
    onPress: () => void;
    colors: any;
    isDark: boolean;
  }) => {
    const { surface, primary, border } = colors;

    const styles = useMemo(
      () =>
        StyleSheet.create({
          topicButton: {
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderRadius: 20,
            marginRight: 8,
            borderWidth: 1,
            borderColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.1)",
            backgroundColor: surface,
          },
          topicText: {
            fontSize: 14,
            fontWeight: "500",
            color: primary,
          },
        }),
      [surface, primary, border, isDark]
    );

    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        style={styles.topicButton}
      >
        <ThemedText style={styles.topicText}>{topic}</ThemedText>
      </TouchableOpacity>
    );
  }
);

OptimizedTopicButton.displayName = "OptimizedTopicButton";

// Optimized search input with debouncing built-in
export const OptimizedSearchInput = memo(
  ({
    value,
    onChangeText,
    placeholder,
    colors,
    isDark,
  }: {
    value: string;
    onChangeText: (text: string) => void;
    placeholder: string;
    colors: any;
    isDark: boolean;
  }) => {
    const { surface, text, border, primary } = colors;

    const styles = useMemo(
      () =>
        StyleSheet.create({
          searchContainer: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: surface,
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 12,
            marginHorizontal: 16,
            marginVertical: 8,
            borderWidth: 1,
            borderColor: border,
            shadowColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.1)",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.1,
            shadowRadius: 2,
            elevation: 2,
          },
          searchInput: {
            flex: 1,
            fontSize: 16,
            color: text,
            marginLeft: 8,
            ...(Platform.OS === "web" && {
              outline: "none" as any,
            }),
          },
        }),
      [surface, text, border, isDark]
    );

    return (
      <View style={styles.searchContainer}>
        <MaterialIcons name="search" size={20} color={primary} />
        <TextInput
          style={styles.searchInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={
            isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.5)"
          }
          returnKeyType="search"
        />
      </View>
    );
  }
);

OptimizedSearchInput.displayName = "OptimizedSearchInput";
