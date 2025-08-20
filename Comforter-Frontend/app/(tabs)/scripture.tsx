import { BookModal, BookSort } from "@/components/BookModal";
import CommentaryModal from "@/components/CommentaryModal";
import { useTheme } from "@/contexts/ThemeContext";
import { useCommentary } from "@/hooks/useCommentary";
import { useToast } from "@/hooks/useToast";
import {
  usePreferredTranslation,
  getTranslationDisplayName,
} from "@/hooks/useUserPreferences";
import { saveVerseToPrayers } from "@/services/prayerService";
import { useBooks, useChapters, useVerses } from "@/hooks/useBibleQueries";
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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";

const LAST_READ_KEY = "scripture_last_read";

export default function ScriptureScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const preferredTranslation = usePreferredTranslation();
  const [bookModalVisible, setBookModalVisible] = useState(false);
  const [bookSort, setBookSort] = useState<BookSort>("traditional");
  const {
    data: booksList,
    isLoading: loadingBooks,
    error: booksError,
  } = useBooks(); // Will use preferred translation
  const [selectedBook, setSelectedBook] = useState("Genesis");
  const [selectedChapter, setSelectedChapter] = useState(1);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [lastSelectedVerse, setLastSelectedVerse] = useState<number | null>(
    null
  );
  const [verses, setVerses] = useState<any[]>([]);
  const [chapters, setChapters] = useState<number[]>([]);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previousTranslation, setPreviousTranslation] =
    useState<string>(preferredTranslation);
  const [previousBook, setPreviousBook] = useState<string>(selectedBook);
  const [previousChapter, setPreviousChapter] =
    useState<number>(selectedChapter);

  // Load last read position on mount
  React.useEffect(() => {
    (async () => {
      try {
        const lastRead = await AsyncStorage.getItem(LAST_READ_KEY);
        if (lastRead) {
          const { book, chapter } = JSON.parse(lastRead);
          setSelectedBook(book);
          // ensure chapter is a number (stored values or older code may have strings)
          setSelectedChapter(Number(chapter) || 1);
        }
      } catch (e) {
        // ignore, use defaults
      }
    })();
  }, []);

  // Invalidate books query when translation changes
  React.useEffect(() => {
    if (previousTranslation !== preferredTranslation) {
      console.log(
        "[Scripture] Translation changed from",
        previousTranslation,
        "to",
        preferredTranslation,
        "- invalidating books query"
      );

      queryClient.invalidateQueries({
        queryKey: ["books", preferredTranslation],
      });

      setPreviousTranslation(preferredTranslation);
    }
  }, [preferredTranslation, previousTranslation, queryClient]);

  // Invalidate chapters query when translation or book changes
  React.useEffect(() => {
    if (
      previousTranslation !== preferredTranslation ||
      previousBook !== selectedBook
    ) {
      console.log(
        "[Scripture] Book or translation changed - invalidating chapters query for",
        selectedBook,
        preferredTranslation
      );

      queryClient.invalidateQueries({
        queryKey: ["chapters", preferredTranslation, selectedBook],
      });

      setPreviousBook(selectedBook);
    }
  }, [
    preferredTranslation,
    selectedBook,
    previousTranslation,
    previousBook,
    queryClient,
  ]);

  // Invalidate verses query when translation, book, or chapter changes
  React.useEffect(() => {
    if (
      previousTranslation !== preferredTranslation ||
      previousBook !== selectedBook ||
      previousChapter !== selectedChapter
    ) {
      console.log(
        "[Scripture] Book, chapter, or translation changed - invalidating verses query for",
        selectedBook,
        selectedChapter,
        preferredTranslation
      );

      queryClient.invalidateQueries({
        queryKey: [
          "verses",
          preferredTranslation,
          selectedBook,
          selectedChapter,
        ],
      });

      setPreviousChapter(selectedChapter);
    }
  }, [
    preferredTranslation,
    selectedBook,
    selectedChapter,
    previousTranslation,
    previousBook,
    previousChapter,
    queryClient,
  ]);

  // Debug: Log preferred translation changes
  React.useEffect(() => {
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log(
        "[Scripture] preferredTranslation changed:",
        preferredTranslation
      );
    }
  }, [preferredTranslation]);

  // Save last read position when book/chapter changes
  React.useEffect(() => {
    (async () => {
      try {
        await AsyncStorage.setItem(
          LAST_READ_KEY,
          JSON.stringify({ book: selectedBook, chapter: selectedChapter })
        );
      } catch (e) {
        // ignore
      }
    })();
    // Clear any selected verses when navigating to a different chapter/book
    setSelectedVerses([]);
    setLastSelectedVerse(null);
  }, [selectedBook, selectedChapter]);

  // Chapters via react-query
  const { data: chaptersData, isLoading: loadingChapters } =
    useChapters(selectedBook); // Will use preferred translation

  React.useEffect(() => {
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[Scripture] chaptersData received:", chaptersData);
      console.log("[Scripture] chaptersData type:", typeof chaptersData);
      console.log("[Scripture] is array?", Array.isArray(chaptersData));
    }

    if (Array.isArray(chaptersData)) {
      // Extract actual chapter numbers (not database IDs)
      const nums = chaptersData.map((c: any) => {
        // If it's a number, assume it's already a chapter number
        if (typeof c === "number") return c;
        // If it's an object, look for chapter field first, then number/id
        return Number(c.chapter ?? c.number ?? c.id ?? 0);
      });
      console.log("[Scripture] normalized chapters:", nums);
      setChapters(nums);
    } else if (chaptersData && Array.isArray((chaptersData as any).response)) {
      // Handle wrapped response like verses
      const nums = (chaptersData as any).response.map((c: any) => {
        // If it's a number, assume it's already a chapter number
        if (typeof c === "number") return c;
        // If it's an object, look for chapter field first, then number/id
        return Number(c.chapter ?? c.number ?? c.id ?? 0);
      });
      console.log(
        "[Scripture] normalized chapters from response wrapper:",
        nums
      );
      setChapters(nums);
    } else {
      console.log("[Scripture] setting empty chapters");
      setChapters([]);
    }
  }, [chaptersData]);

  // books are provided by useBooks hook above

  // Verses via react-query (with prefetch handled inside hook)
  const {
    data: versesData,
    isLoading: loadingVersesQuery,
    isError: versesError,
  } = useVerses(selectedBook, selectedChapter); // Will use preferred translation

  React.useEffect(() => {
    setLoadingVerses(Boolean(loadingVersesQuery));
    setError(versesError ? "Failed to load verses" : null);

    // Debug logging
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[Scripture] versesData:", versesData);
      console.log("[Scripture] loadingVersesQuery:", loadingVersesQuery);
      console.log("[Scripture] versesError:", versesError);
    }

    // Normalize backend verse objects into { num, text }
    function normalizeArray(arr: any[]): any[] {
      return arr.map((item: any) => {
        const num = item.verse ?? item.num ?? item.number ?? item.id ?? 0;
        const text = item.text ?? item.content ?? item.body ?? "";
        return { num, text };
      });
    }

    if (Array.isArray(versesData)) {
      const normalized = normalizeArray(versesData);
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        console.log(
          "[Scripture] normalized from array:",
          normalized.length,
          "verses"
        );
      }
      setVerses(normalized);
    } else if (versesData && Array.isArray((versesData as any).response)) {
      const normalized = normalizeArray((versesData as any).response);
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        console.log(
          "[Scripture] normalized from response wrapper:",
          normalized.length,
          "verses"
        );
      }
      setVerses(normalized);
    } else if (versesData && Array.isArray((versesData as any).verses)) {
      const normalized = normalizeArray((versesData as any).verses);
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        console.log(
          "[Scripture] normalized from wrapper:",
          normalized.length,
          "verses"
        );
      }
      setVerses(normalized);
    } else if (!loadingVersesQuery && !versesError) {
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        console.log("[Scripture] setting empty verses");
      }
      setVerses([]);
    }
  }, [versesData, loadingVersesQuery, versesError]);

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
            {getTranslationDisplayName(preferredTranslation)}
          </Text>
          {selectedVerses.length > 0 && (
            <Text style={[styles.headerSubtitle, { color: colors.primary }]}>
              {selectedVerses.length} selected
            </Text>
          )}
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
        {/* Previous Chapter Button - invisible if on first chapter */}
        <TouchableOpacity
          style={[
            styles.chapterNavBtn,
            {
              borderColor: colors.primary,
              opacity: Number(selectedChapter) > 1 ? 1 : 0,
            },
          ]}
          onPress={() => {
            if (Number(selectedChapter) > 1) {
              setSelectedChapter((prev) => Number(prev) - 1);
            }
          }}
          disabled={Number(selectedChapter) <= 1}
        >
          <Text style={[styles.chapterNavText, { color: colors.primary }]}>
            {"< " +
              selectedBook +
              " " +
              Math.max(1, Number(selectedChapter) - 1)}
          </Text>
        </TouchableOpacity>

        {/* Current Chapter Display */}
        <View
          style={[styles.chapterNavBtn, { backgroundColor: colors.primary }]}
        >
          <Text
            style={[
              styles.chapterNavText,
              { color: "#fff", fontWeight: "700" },
            ]}
          >
            Chapter {selectedChapter}
          </Text>
        </View>

        {/* Next Chapter Button - invisible if on last chapter */}
        <TouchableOpacity
          style={[
            styles.chapterNavBtn,
            {
              borderColor: colors.primary,
              opacity:
                chapters.length > 0 &&
                Number(selectedChapter) >= Math.max(...chapters)
                  ? 0
                  : 1,
            },
          ]}
          onPress={() => {
            const isLastChapter =
              chapters.length > 0 &&
              Number(selectedChapter) >= Math.max(...chapters);
            if (isLastChapter) return;

            console.log(
              "[Next Chapter] Current chapter:",
              selectedChapter,
              "Type:",
              typeof selectedChapter
            );
            console.log("[Next Chapter] Chapters array:", chapters);

            if (chapters.length > 0) {
              // Use actual chapter data when available
              const maxChapter = Math.max(...chapters);
              console.log("[Next Chapter] Max chapter from data:", maxChapter);
              const currentNum = Number(selectedChapter);
              if (currentNum < maxChapter) {
                setSelectedChapter((prev) => {
                  const newChapter = Number(prev) + 1;
                  console.log("[Next Chapter] Setting chapter to:", newChapter);
                  return newChapter;
                });
              }
            } else {
              // When chapters data not loaded yet, allow conservative navigation
              console.log(
                "[Next Chapter] Chapters not loaded, allowing conservative navigation"
              );
              setSelectedChapter((prev) => {
                const newChapter = Number(prev) + 1;
                console.log(
                  "[Next Chapter] Setting chapter to:",
                  newChapter,
                  "(unvalidated)"
                );
                return newChapter;
              });
            }
          }}
          disabled={
            chapters.length > 0 &&
            Number(selectedChapter) >= Math.max(...chapters)
          }
        >
          <Text style={[styles.chapterNavText, { color: colors.primary }]}>
            {selectedBook + " " + (Number(selectedChapter) + 1) + " >"}
          </Text>
        </TouchableOpacity>
      </View>
      {/* Scripture Content */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
        <Text style={[styles.chapterTitle, { color: colors.text }]}>
          {" "}
          {selectedBook} {selectedChapter}{" "}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.secondary }]}>
          {getTranslationDisplayName(preferredTranslation)}
        </Text>
        {error && (
          <Text style={{ color: "red", textAlign: "center", marginBottom: 12 }}>
            {error}
          </Text>
        )}
        {loadingVerses ? (
          <Text style={{ color: colors.secondary, textAlign: "center" }}>
            Loading verses...
          </Text>
        ) : (
          verses.map((v: any) => {
            const isSelected = selectedVerses.includes(v.num);
            return (
              <TouchableOpacity
                key={v.num}
                activeOpacity={0.8}
                onPress={() => {
                  // toggle selection for multi-select and track last-selected
                  setSelectedVerses((prev) => {
                    if (prev.includes(v.num)) {
                      const next = prev.filter((n) => n !== v.num);
                      // if we removed the lastSelectedVerse, update it to the last item in next
                      if (lastSelectedVerse === v.num) {
                        setLastSelectedVerse(
                          next.length ? next[next.length - 1] : null
                        );
                      }
                      return next;
                    }
                    // selecting: append and mark as last selected
                    setLastSelectedVerse(v.num);
                    return [...prev, v.num];
                  });
                }}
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
                {/* per-verse inline actions removed in favor of bottom-bar actions */}
              </TouchableOpacity>
            );
          })
        )}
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
        {/* Note action removed - use dedicated notes UI elsewhere */}
        <TouchableOpacity style={styles.bottomAction}>
          <Ionicons name="share-outline" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Share
          </Text>
        </TouchableOpacity>

        {/* Save Selected Verses (multi-select) */}
        <TouchableOpacity
          style={styles.bottomAction}
          onPress={async () => {
            if (!selectedVerses || selectedVerses.length === 0) {
              toast.info("No verses selected", "Select verses");
              return;
            }

            // Find verse objects for selected numbers
            const toSave = verses.filter((v) => selectedVerses.includes(v.num));
            let saved = 0;
            for (const vs of toSave) {
              try {
                const result = await saveVerseToPrayers({
                  num: vs.num,
                  text: vs.text,
                  book: selectedBook,
                  chapter: selectedChapter,
                });
                if (result.success) saved += 1;
              } catch (e) {
                // ignore individual save errors
              }
            }
            if (saved > 0) {
              toast.success(`${saved} verse(s) saved`, "Saved");
              // clear selection
              setSelectedVerses([]);
              setLastSelectedVerse(null);
            } else {
              toast.error("No verses were saved", "Save Failed");
            }
          }}
        >
          <MaterialIcons name="bookmark" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Save
          </Text>
        </TouchableOpacity>
        {/* Commentary for selected verses */}
        <TouchableOpacity
          style={styles.bottomAction}
          onPress={() => {
            if (!selectedVerses || selectedVerses.length === 0) {
              toast.info("No verses selected", "Select verses");
              return;
            }

            const selectedNums = selectedVerses.slice();
            const ref = `${selectedBook} ${selectedChapter}:${selectedNums.join(
              ","
            )}`;
            const combinedText = selectedNums
              .map((n) => {
                const found = verses.find((x) => x.num === n);
                return found ? `${n}. ${found.text}` : "";
              })
              .filter(Boolean)
              .join("\n\n");

            fetchCommentary(`${ref}\n\n${combinedText}`);
          }}
        >
          <MaterialIcons name="menu-book" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Commentary
          </Text>
        </TouchableOpacity>
        {/* <TouchableOpacity style={styles.bottomAction}>
          <MaterialIcons name="menu-book" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Books
          </Text>
        </TouchableOpacity> */}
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
        books={
          Array.isArray(booksList)
            ? (booksList as { name: string; chapters: number }[])
            : null
        }
        loading={loadingBooks}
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
