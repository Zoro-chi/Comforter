import { BookModal, BookSort } from "@/components/BookModal";
import CommentaryModal from "@/components/CommentaryModal";
import { useTheme } from "@/contexts/ThemeContext";
import { useCommentary } from "@/hooks/useCommentary";
import { saveVerseToPrayers } from "@/services/prayerService";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dummy data for demonstration
const scriptureData = {
  book: "John",
  chapter: 3,
  version: "New International Version",
  verses: [
    {
      num: 1,
      text: "Now there was a Pharisee, a man named Nicodemus who was a member of the Jewish ruling council.",
    },
    {
      num: 2,
      text: "He came to Jesus at night and said, 'Rabbi, we know that you are a teacher who has come from God. For no one could perform the signs you are doing if God were not with him.'",
    },
    {
      num: 3,
      text: 'Jesus replied, "Very truly I tell you, no one can see the kingdom of God unless they are born again."',
    },
    {
      num: 4,
      text: '"How can someone be born when they are old?" Nicodemus asked. "Surely they cannot enter a second time into their mother\'s womb to be born!"',
    },
    {
      num: 5,
      text: 'Jesus answered, "Very truly I tell you, no one can enter the kingdom of God unless they are born of water and the Spirit."',
    },
  ],
};

export default function ScriptureScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [bookModalVisible, setBookModalVisible] = useState(false);
  const [bookSort, setBookSort] = useState<BookSort>("traditional");
  const [selectedBook, setSelectedBook] = useState(scriptureData.book);
  const [selectedChapter, setSelectedChapter] = useState(scriptureData.chapter);
  const [selectedVerseNum, setSelectedVerseNum] = useState<number | null>(null);

  // Commentary modal logic
  const {
    showCommentaryModal,
    commentary,
    commentaryLoading,
    fetchCommentary,
    closeCommentaryModal,
  } = useCommentary();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View style={[styles.headerRow, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerIcon}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <TouchableOpacity onPress={() => setBookModalVisible(true)}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {selectedBook} {selectedChapter}
            </Text>
          </TouchableOpacity>
          <Text style={[styles.headerSubtitle, { color: colors.secondary }]}>
            {scriptureData.version}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerIcon}>
            <MaterialIcons name="format-size" size={22} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIcon}>
            <Ionicons name="bookmark-outline" size={22} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIcon}>
            <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>
      {/* Chapter Nav */}
      <View style={styles.chapterNavRow}>
        <TouchableOpacity
          style={[styles.chapterNavBtn, { borderColor: colors.primary }]}
        >
          <Text style={[styles.chapterNavText, { color: colors.primary }]}>
            {"< John 2"}
          </Text>
        </TouchableOpacity>
        <View
          style={[styles.chapterNavBtn, { backgroundColor: colors.primary }]}
        >
          <Text
            style={[
              styles.chapterNavText,
              { color: "#fff", fontWeight: "700" },
            ]}
          >
            Chapter 3
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.chapterNavBtn, { borderColor: "transparent" }]}
        >
          <Text style={[styles.chapterNavText, { color: colors.primary }]}>
            {"John 4 >"}
          </Text>
        </TouchableOpacity>
      </View>
      {/* Scripture Content */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
        <Text style={[styles.chapterTitle, { color: colors.text }]}>
          John 3
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.secondary }]}>
          Jesus Teaches Nicodemus
        </Text>
        {scriptureData.verses.map((v) => {
          const isSelected = selectedVerseNum === v.num;
          return (
            <TouchableOpacity
              key={v.num}
              activeOpacity={0.8}
              onPress={() => setSelectedVerseNum(v.num)}
              style={
                isSelected
                  ? [
                      styles.verseHighlight,
                      {
                        borderColor: colors.primary,
                        backgroundColor: colors.surface + "22",
                      },
                    ]
                  : null
              }
            >
              <Text style={[styles.verse, { color: colors.text }]}>
                <Text style={styles.verseNum}>{v.num} </Text>
                {v.text}
              </Text>
              {isSelected && (
                <View style={styles.verseActions}>
                  <TouchableOpacity
                    style={[
                      styles.verseActionBtn,
                      { borderColor: colors.primary },
                    ]}
                    onPress={async () => {
                      const success = await saveVerseToPrayers({
                        num: v.num,
                        text: v.text,
                        book: selectedBook,
                        chapter: selectedChapter,
                      });
                      Alert.alert(
                        success ? "Saved to Prayers" : "Error",
                        success
                          ? "This verse has been added to your prayers."
                          : "Could not save."
                      );
                    }}
                  >
                    <Ionicons
                      name="bookmark"
                      size={18}
                      color={colors.primary}
                    />
                    <Text
                      style={[
                        styles.verseActionText,
                        { color: colors.primary },
                      ]}
                    >
                      Save to Prayers
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.verseActionBtn,
                      { borderColor: colors.primary },
                    ]}
                    onPress={() => fetchCommentary(v.text)}
                  >
                    <MaterialIcons
                      name="comment"
                      size={18}
                      color={colors.primary}
                    />
                    <Text
                      style={[
                        styles.verseActionText,
                        { color: colors.primary },
                      ]}
                    >
                      Commentary
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {/* Bottom Actions */}
      <View
        style={[
          styles.bottomBar,
          { borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <TouchableOpacity style={styles.bottomAction}>
          <MaterialIcons name="edit" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Highlight
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.bottomAction}>
          <MaterialIcons
            name="sticky-note-2"
            size={22}
            color={colors.primary}
          />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Note
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.bottomAction}>
          <Ionicons name="share-outline" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Share
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.bottomAction}>
          <MaterialIcons name="menu-book" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Books
          </Text>
        </TouchableOpacity>
      </View>
      <BookModal
        visible={bookModalVisible}
        onClose={() => setBookModalVisible(false)}
        onSelect={(book, chapter) => {
          setSelectedBook(book);
          setSelectedChapter(chapter);
          // Optionally, update scriptureData here or trigger navigation
        }}
        selectedBook={selectedBook}
        sort={bookSort}
        setSort={setBookSort}
      />
      {/* Commentary Modal */}
      <CommentaryModal
        visible={showCommentaryModal}
        onClose={closeCommentaryModal}
        commentary={commentary}
        isLoading={commentaryLoading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: "transparent",
  },
  headerIcon: {
    padding: 8,
  },
  headerTextWrap: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  headerSubtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  chapterNavRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "transparent",
  },
  chapterNavBtn: {
    borderWidth: 2,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 18,
    marginHorizontal: 2,
    backgroundColor: "transparent",
  },
  chapterNavText: {
    fontSize: 15,
    fontWeight: "600",
  },
  chapterTitle: {
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 12,
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 18,
    color: "#888",
  },
  verse: {
    fontSize: 17,
    lineHeight: 28,
    marginBottom: 8,
  },
  verseNum: {
    fontWeight: "700",
    color: "#7C3AED",
    fontSize: 15,
  },
  verseHighlight: {
    borderWidth: 2,
    borderRadius: 10,
    marginBottom: 4,
    padding: 6,
  },
  verseActions: {
    flexDirection: "row",
    marginTop: 6,
    gap: 12,
  },
  verseActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 10,
    marginRight: 8,
    backgroundColor: "#fff",
  },
  verseActionText: {
    fontSize: 13,
    fontWeight: "500",
    marginLeft: 4,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1.5,
    paddingVertical: 8,
    paddingBottom: 10,
  },
  bottomAction: {
    alignItems: "center",
    flex: 1,
  },
  bottomActionText: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 2,
  },
});
