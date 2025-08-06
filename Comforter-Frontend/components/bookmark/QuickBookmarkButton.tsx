import React, { useState } from "react";
import { TouchableOpacity, Alert } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { bookmarkService } from "@/services";
import { CreateBookmarkData } from "@/types/bookmark";
import { useTheme } from "@/contexts/ThemeContext";

interface QuickBookmarkButtonProps {
  title: string;
  content?: string;
  reference?: string;
  category?: string;
  description?: string;
  size?: number;
  color?: string;
  onBookmarked?: () => void;
}

const QuickBookmarkButton: React.FC<QuickBookmarkButtonProps> = ({
  title,
  content,
  reference,
  category = "general",
  description,
  size = 24,
  color, // Remove default here
  onBookmarked,
}) => {
  const { colors } = useTheme();
  const [isBookmarking, setIsBookmarking] = useState(false);

  // Use theme color if no color prop provided
  const iconColor = color || colors.tint;

  const handleBookmark = async () => {
    if (isBookmarking) return;

    try {
      setIsBookmarking(true);

      const bookmarkData: CreateBookmarkData = {
        title,
        content,
        reference,
        category,
        description,
        tags: [], // Could be enhanced to auto-generate tags
      };

      await bookmarkService.createBookmark(bookmarkData);

      Alert.alert(
        "Bookmarked!",
        `"${title}" has been added to your bookmarks.`,
        [{ text: "OK", style: "default" }]
      );

      onBookmarked?.();
    } catch (error) {
      console.error("Error bookmarking:", error);
      Alert.alert("Error", "Failed to bookmark this item. Please try again.", [
        { text: "OK", style: "default" },
      ]);
    } finally {
      setIsBookmarking(false);
    }
  };

  return (
    <TouchableOpacity onPress={handleBookmark} disabled={isBookmarking}>
      <MaterialIcons
        name={isBookmarking ? "hourglass-empty" : "bookmark-add"}
        size={size}
        color={iconColor}
      />
    </TouchableOpacity>
  );
};

export default QuickBookmarkButton;
