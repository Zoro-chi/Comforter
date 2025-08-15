import { BIBLE_BOOKS } from "@/constants/BibleBooks";
import { useTheme } from "@/contexts/ThemeContext";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export type BookSort = "traditional" | "alphabetical";

interface BookModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (book: string, chapter: number) => void;
  selectedBook: string;
  sort: BookSort;
  setSort: (s: BookSort) => void;
  // optional list of books provided externally (from backend)
  books?: Array<{ name: string; chapters: number }> | null;
  loading?: boolean;
}

export const BookModal: React.FC<BookModalProps> = ({
  visible,
  onClose,
  onSelect,
  selectedBook,
  sort,
  setSort,
  books: externalBooks,
  loading,
}) => {
  const { colors } = useTheme();
  const [expandedBook, setExpandedBook] = useState<string | null>(selectedBook);

  // Use externally-provided books when available, otherwise fallback to bundled list
  const books = React.useMemo(() => {
    const source = (
      externalBooks && externalBooks.length ? externalBooks : BIBLE_BOOKS
    ) as any[];
    const arr = [...source];
    if (sort === "alphabetical")
      arr.sort((a, b) => a.name.localeCompare(b.name));
    return arr;
  }, [sort, externalBooks]);

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: colors.background,
        }}
      >
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={onClose}>
              <Text style={[styles.modalHeaderText, { color: colors.text }]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <Text
              style={[
                styles.modalHeaderText,
                { color: colors.text, fontWeight: "700" },
              ]}
            >
              Books
            </Text>
            <Text
              style={[
                styles.modalHeaderText,
                { color: colors.text, opacity: 0.7 },
              ]}
            >
              History
            </Text>
          </View>
          {/* Book List */}
          <ScrollView style={{ flex: 1 }}>
            {loading ? (
              <Text
                style={{
                  color: colors.text,
                  padding: 20,
                  textAlign: "center",
                }}
              >
                Loading books...
              </Text>
            ) : books.length === 0 ? (
              <Text
                style={{
                  color: colors.text,
                  padding: 20,
                  textAlign: "center",
                }}
              >
                No books found
              </Text>
            ) : (
              books.map((book) => (
                <View key={book.name}>
                  <TouchableOpacity
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 15,
                      paddingHorizontal: 20,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                    onPress={() =>
                      setExpandedBook(
                        expandedBook === book.name ? null : book.name
                      )
                    }
                  >
                    <Text
                      style={{
                        color: colors.text,
                        fontWeight: book.name === selectedBook ? "700" : "400",
                        fontSize: 18,
                        flex: 1,
                      }}
                    >
                      {book.name}
                    </Text>
                    {/* Speaker icon and expand/collapse */}
                    <Text
                      style={{
                        color: colors.text,
                        marginRight: 8,
                        opacity: 0.5,
                      }}
                    >
                      🔊
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 18 }}>
                      {expandedBook === book.name ? "▾" : "▸"}
                    </Text>
                  </TouchableOpacity>
                  {/* Chapters grid */}
                  {expandedBook === book.name && (
                    <View style={styles.chaptersGrid}>
                      {/* <TouchableOpacity
                        style={[
                          styles.chapterCell,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text style={{ color: colors.text, fontSize: 18 }}>
                          ⓘ
                        </Text>
                      </TouchableOpacity> */}
                      {Array.from({ length: book.chapters || 0 }, (_, i) => (
                        <TouchableOpacity
                          key={i + 1}
                          style={[
                            styles.chapterCell,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                          onPress={() => {
                            onSelect(book.name, i + 1);
                            onClose();
                          }}
                        >
                          <Text style={{ color: colors.text }}>{i + 1}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </ScrollView>
          {/* Sort Tabs */}
          <View style={styles.sortTabsRow}>
            <Pressable
              style={[
                styles.sortTab,
                sort === "traditional" && { backgroundColor: colors.card },
              ]}
              onPress={() => setSort("traditional")}
            >
              <Text
                style={{
                  color: colors.text,
                  fontWeight: sort === "traditional" ? "700" : "400",
                }}
              >
                Traditional
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.sortTab,
                sort === "alphabetical" && { backgroundColor: colors.card },
              ]}
              onPress={() => setSort("alphabetical")}
            >
              <Text
                style={{
                  color: colors.text,
                  fontWeight: sort === "alphabetical" ? "700" : "400",
                }}
              >
                Alphabetical
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modal: {
    // make the modal fill 90% of screen to show content
    height: "90%",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: 12,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
  },
  modalHeaderText: {
    fontSize: 20,
    fontWeight: "500",
  },
  chaptersGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignContent: "center",
    paddingHorizontal: 8,
    paddingBottom: 12,
  },
  chapterCell: {
    width: 48,
    height: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    margin: 4,
    borderWidth: 1,
  },
  sortTabsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  sortTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    marginHorizontal: 4,
    borderRadius: 10,
  },
});
