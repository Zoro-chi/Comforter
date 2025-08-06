import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons, AntDesign } from "@expo/vector-icons";
import {
  Bookmark,
  UpdateBookmarkData,
  BookmarkCategory,
} from "@/types/bookmark";
import { ThemedText } from "@/components/ThemedText";
import { Colors } from "@/constants/Colors";

interface EditBookmarkModalProps {
  visible: boolean;
  bookmark: Bookmark | null;
  onClose: () => void;
  onSave: (bookmarkData: UpdateBookmarkData) => void;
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

const EditBookmarkModal: React.FC<EditBookmarkModalProps> = ({
  visible,
  bookmark,
  onClose,
  onSave,
  colors = Colors.light, // Default fallback
}) => {
  const [formData, setFormData] = useState<UpdateBookmarkData>({
    title: "",
    description: "",
    reference: "",
    content: "",
    category: "general",
    tags: [],
  });

  const [tagInput, setTagInput] = useState("");
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Update form data when bookmark changes
  useEffect(() => {
    if (bookmark) {
      setFormData({
        title: bookmark.title,
        description: bookmark.description || "",
        reference: bookmark.reference || "",
        content: bookmark.content || "",
        category: (bookmark.category as BookmarkCategory) || "general",
        tags: bookmark.tags || [],
      });
    }
  }, [bookmark]);

  const resetForm = () => {
    setTagInput("");
    setErrors({});
  };

  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.title?.trim()) {
      newErrors.title = "Title is required";
    }

    if (!formData.content?.trim() && !formData.description?.trim()) {
      newErrors.content = "Either content or description is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validateForm()) {
      return;
    }

    const bookmarkData: UpdateBookmarkData = {
      title: formData.title?.trim(),
      description: formData.description?.trim() || undefined,
      reference: formData.reference?.trim() || undefined,
      content: formData.content?.trim() || undefined,
      category: formData.category,
      tags: formData.tags?.filter((tag) => tag.trim().length > 0),
    };

    onSave(bookmarkData);
    resetForm();
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !formData.tags?.includes(tag)) {
      setFormData((prev) => ({
        ...prev,
        tags: [...(prev.tags || []), tag],
      }));
      setTagInput("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags?.filter((tag) => tag !== tagToRemove),
    }));
  };

  const handleTagInputSubmit = () => {
    addTag();
  };

  if (!bookmark) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <KeyboardAvoidingView
          style={styles.keyboardAvoid}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={handleClose}>
              <AntDesign name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <ThemedText style={styles.headerTitle}>Edit Bookmark</ThemedText>
            <TouchableOpacity onPress={handleSave}>
              <ThemedText style={[styles.saveButton, { color: colors.tint }]}>
                Save
              </ThemedText>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {/* Title */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.text }]}>
                Title *
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surface,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                  errors.title && { borderColor: colors.error || "#F44336" },
                ]}
                placeholder="Enter bookmark title"
                placeholderTextColor={colors.tabIconDefault}
                value={formData.title}
                onChangeText={(text) =>
                  setFormData((prev) => ({ ...prev, title: text }))
                }
                maxLength={100}
              />
              {errors.title && (
                <Text
                  style={[
                    styles.errorText,
                    { color: colors.error || "#F44336" },
                  ]}
                >
                  {errors.title}
                </Text>
              )}
            </View>

            {/* Category */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.text }]}>
                Category
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.categoryScroll}
              >
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category.value}
                    style={[
                      styles.categoryButton,
                      {
                        backgroundColor:
                          formData.category === category.value
                            ? colors.tint
                            : colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() =>
                      setFormData((prev) => ({
                        ...prev,
                        category: category.value,
                      }))
                    }
                  >
                    <MaterialIcons
                      name={category.icon as any}
                      size={20}
                      color={
                        formData.category === category.value
                          ? "white"
                          : colors.icon
                      }
                    />
                    <Text
                      style={[
                        styles.categoryText,
                        {
                          color:
                            formData.category === category.value
                              ? "white"
                              : colors.text,
                        },
                      ]}
                    >
                      {category.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Reference */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.text }]}>
                Scripture Reference
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surface,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="e.g., John 3:16, Psalm 23:1-4"
                placeholderTextColor={colors.tabIconDefault}
                value={formData.reference}
                onChangeText={(text) =>
                  setFormData((prev) => ({ ...prev, reference: text }))
                }
                maxLength={50}
              />
            </View>

            {/* Description */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.text }]}>
                Description
              </Text>
              <TextInput
                style={[
                  styles.textArea,
                  {
                    backgroundColor: colors.surface,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="Brief description of this bookmark"
                placeholderTextColor={colors.tabIconDefault}
                value={formData.description}
                onChangeText={(text) =>
                  setFormData((prev) => ({ ...prev, description: text }))
                }
                multiline
                numberOfLines={3}
                maxLength={200}
              />
            </View>

            {/* Content */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.text }]}>
                Content
              </Text>
              <TextInput
                style={[
                  styles.textArea,
                  {
                    backgroundColor: colors.surface,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                  errors.content && { borderColor: colors.error || "#F44336" },
                ]}
                placeholder="The actual content you want to bookmark"
                placeholderTextColor={colors.tabIconDefault}
                value={formData.content}
                onChangeText={(text) =>
                  setFormData((prev) => ({ ...prev, content: text }))
                }
                multiline
                numberOfLines={4}
                maxLength={1000}
              />
              {errors.content && (
                <Text
                  style={[
                    styles.errorText,
                    { color: colors.error || "#F44336" },
                  ]}
                >
                  {errors.content}
                </Text>
              )}
            </View>

            {/* Tags */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.text }]}>Tags</Text>
              <View style={styles.tagInputContainer}>
                <TextInput
                  style={[
                    styles.tagInput,
                    {
                      backgroundColor: colors.surface,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  placeholder="Add a tag"
                  placeholderTextColor={colors.tabIconDefault}
                  value={tagInput}
                  onChangeText={setTagInput}
                  onSubmitEditing={handleTagInputSubmit}
                  maxLength={20}
                />
                <TouchableOpacity
                  style={[
                    styles.addTagButton,
                    { backgroundColor: colors.tint },
                  ]}
                  onPress={addTag}
                  disabled={!tagInput.trim()}
                >
                  <AntDesign name="plus" size={16} color="white" />
                </TouchableOpacity>
              </View>

              {formData.tags && formData.tags.length > 0 && (
                <View style={styles.tagsContainer}>
                  {formData.tags.map((tag, index) => (
                    <View
                      key={index}
                      style={[
                        styles.tag,
                        { backgroundColor: colors.tint + "20" },
                      ]}
                    >
                      <Text style={[styles.tagText, { color: colors.tint }]}>
                        #{tag}
                      </Text>
                      <TouchableOpacity
                        onPress={() => removeTag(tag)}
                        style={styles.removeTagButton}
                      >
                        <AntDesign name="close" size={12} color={colors.tint} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Metadata */}
            <View style={[styles.section, styles.metadataSection]}>
              <Text
                style={[styles.metadataLabel, { color: colors.tabIconDefault }]}
              >
                Created: {new Date(bookmark.createdAt).toLocaleDateString()}
              </Text>
              {bookmark.updatedAt !== bookmark.createdAt && (
                <Text
                  style={[
                    styles.metadataLabel,
                    { color: colors.tabIconDefault },
                  ]}
                >
                  Last updated:{" "}
                  {new Date(bookmark.updatedAt).toLocaleDateString()}
                </Text>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoid: {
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
  saveButton: {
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
  label: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    textAlignVertical: "top",
    minHeight: 80,
  },
  errorText: {
    color: "#F44336", // Keep red for errors but could use colors.error in component
    fontSize: 14,
    marginTop: 4,
  },
  categoryScroll: {
    marginVertical: 8,
  },
  categoryButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  categoryText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: "500",
  },
  tagInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  tagInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    marginRight: 8,
  },
  addTagButton: {
    padding: 8,
    borderRadius: 6,
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "500",
  },
  removeTagButton: {
    marginLeft: 4,
    padding: 2,
  },
  metadataSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.05)", // Use lighter separator
    paddingTop: 16,
    marginBottom: 32,
  },
  metadataLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
});

export default EditBookmarkModal;
