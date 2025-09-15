import { BookModal, BookSort } from "@/components/BookModal";
import CommentaryModal from "@/components/CommentaryModal";
import { useTheme } from "@/contexts/ThemeContext";
import { useCommentary } from "@/hooks/useCommentary";
import { useToast } from "@/hooks/useToast";
import { TtsProvider, useTTS } from "@/components/tts/TtsProvider";
import MiniAudioController from "@/components/tts/MiniAudioController";
import TtsSettings from "@/components/tts/TTSSettingsModal";
import { ScripturePageSEO } from "@/components/EnhancedSEO";
import {
  usePreferredTranslation,
  getTranslationDisplayName,
  useFontSize,
} from "@/hooks/useUserPreferences";
import { bookmarkService } from "@/services/bookmarkService";
import { useBooks, useChapters, useVerses } from "@/hooks/useBibleQueries";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import React, { useState, useRef, useEffect } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Share,
  Platform,
  Modal,
} from "react-native";
import * as Linking from "expo-linking";
import { findNodeHandle, UIManager } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import SafeNetInfo from "@/utils/safeNetInfo";
import { userDataSyncService } from "@/services/userDataSyncService";

const LAST_READ_KEY = "scripture_last_read";
const LOCAL_HIGHLIGHTS_KEY = "scripture_local_highlights";

// Inner component that has access to TTS context
function ScriptureContent() {
  const tts = useTTS();

  return <ScriptureScreenInner tts={tts} />;
}

// Main component with TTS provider
export default function ScriptureScreen() {
  return (
    <>
      {/* SEO optimization for Scripture page */}
      <ScripturePageSEO />
      <TtsProvider>
        <ScriptureContent />
      </TtsProvider>
    </>
  );
}

function ScriptureScreenInner({ tts }: { tts: ReturnType<typeof useTTS> }) {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const preferredTranslation = usePreferredTranslation();
  const { fontSize, fontSizeValue } = useFontSize();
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

  // Share and Highlight modals
  const [showShareModal, setShowShareModal] = useState(false);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [showSaveHighlightModal, setShowSaveHighlightModal] = useState(false);
  const [showFontSizeModal, setShowFontSizeModal] = useState(false);
  const [showTTSSettingsModal, setShowTTSSettingsModal] = useState(false);
  const [selectedHighlightColor, setSelectedHighlightColor] =
    useState<string>("#FFFF00"); // Default yellow

  // Track highlighted verses with their colors
  const [highlightedVerses, setHighlightedVerses] = useState<
    Record<number, string>
  >({});
  const [pendingHighlightSave, setPendingHighlightSave] = useState<{
    verses: number[];
    color: string;
    reference: string;
    text: string;
  } | null>(null);

  // Highlight colors options
  const highlightColors = [
    { name: "Yellow", value: "#FFFF00" },
    { name: "Green", value: "#90EE90" },
    { name: "Blue", value: "#87CEEB" },
    { name: "Pink", value: "#FFB6C1" },
    { name: "Orange", value: "#FFA500" },
    { name: "Purple", value: "#DDA0DD" },
  ];

  // Convert a hex color (e.g. "#90EE90") to a normalized color name used for tags
  const hexToColorName = (hex?: string): string | null => {
    if (!hex) return null;
    const h = hex.trim().toLowerCase();
    const map: Record<string, string> = {
      "#ffff00": "yellow",
      "#90ee90": "green",
      "#87ceeb": "blue",
      "#ffb6c1": "pink",
      "#ffa500": "orange",
      "#dda0dd": "purple",
    };
    return map[h] ?? null;
  };

  // Font size options
  const fontSizeOptions = [
    { name: "Small", value: "small", size: 15 },
    { name: "Medium", value: "medium", size: 17 },
    { name: "Large", value: "large", size: 19 },
    { name: "Extra Large", value: "xlarge", size: 21 },
  ];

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

  // Apply navigation params (book, chapter, verses) if present
  React.useEffect(() => {
    try {
      const { book, chapter, verses } = params as {
        book?: string;
        chapter?: string;
        verses?: string;
      };

      // Only apply params if they exist and are different from current state
      let hasChanges = false;

      if (book && String(book) !== selectedBook) {
        setSelectedBook(String(book));
        hasChanges = true;
      }

      if (chapter) {
        const num = Number(chapter);
        if (!Number.isNaN(num) && num > 0 && num !== selectedChapter) {
          setSelectedChapter(num);
          hasChanges = true;
        }
      }

      if (verses) {
        // verses may be comma-separated (e.g. "1,2,3") or range "2-4"
        const parsed: number[] = [];
        verses.split(",").forEach((part) => {
          const p = part.trim();
          if (!p) return;
          if (p.includes("-")) {
            const [start, end] = p.split("-").map((s) => Number(s));
            if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
              for (let i = start; i <= end; i++) parsed.push(i);
            }
          } else {
            const n = Number(p);
            if (!Number.isNaN(n)) parsed.push(n);
          }
        });
        if (parsed.length) {
          // Only update if different to avoid update loops
          const areSame =
            parsed.length === selectedVerses.length &&
            parsed.every((v, i) => v === selectedVerses[i]);
          if (!areSame) {
            setSelectedVerses(parsed);
            setLastSelectedVerse(parsed[parsed.length - 1] ?? null);
            hasChanges = true;
          }
        }
      }

      // Clear params after applying them to prevent them from interfering with manual navigation
      if (hasChanges && (book || chapter || verses)) {
        setTimeout(() => {
          router.replace("/(tabs)/scripture");
        }, 100); // Small delay to let state updates complete
      }
    } catch (e) {
      // ignore malformed params
    }
    // only run on mount/navigation change
  }, [params, selectedBook, selectedChapter, selectedVerses, router]);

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

  // Fetch bookmarks to load saved highlights
  const { data: bookmarks = [] } = useQuery({
    queryKey: ["bookmarks"],
    queryFn: () => bookmarkService.getUserBookmarks(),
  });

  // Clear highlights when book or chapter changes, then load highlights for this chapter
  React.useEffect(() => {
    // Don't clear highlights immediately - wait for bookmarks to load
    if (bookmarks.length === 0) {
      // If bookmarks haven't loaded yet, keep existing highlights
      return;
    }

    setHighlightedVerses({});

    // Load highlights from bookmarks and local storage for this chapter
    const loadHighlights = async () => {
      const currentReference = `${selectedBook} ${selectedChapter}`;
      const newHighlights: Record<number, string> = {};

      console.log(`[Highlights] Loading highlights for ${currentReference}`);
      console.log(`[Highlights] Available bookmarks:`, bookmarks.length);

      // Load highlights from bookmarks
      bookmarks.forEach((bookmark) => {
        // Check if this bookmark is a highlight for the current chapter
        if (
          bookmark.category === "highlight" &&
          bookmark.reference &&
          bookmark.tags?.includes("highlight")
        ) {
          console.log(
            `[Highlights] Processing bookmark:`,
            bookmark.reference,
            bookmark.tags
          );

          // Parse the reference to see if it matches current chapter
          const refMatch = bookmark.reference.match(
            /^(.+)\s+(\d+):([\d,\-\s]+)$/
          );
          if (refMatch) {
            const bookName = refMatch[1].trim();
            const chapterNum = Number(refMatch[2]);
            const versesStr = refMatch[3].trim().replace(/\s+/g, "");

            console.log(
              `[Highlights] Parsed: ${bookName} ${chapterNum} vs ${selectedBook} ${selectedChapter}`
            );

            // Check if this highlight is for the current book and chapter
            if (bookName === selectedBook && chapterNum === selectedChapter) {
              // Find the color from tags (look for color names in lowercase)
              const colorTag = bookmark.tags?.find((tag) =>
                [
                  "yellow",
                  "green",
                  "blue",
                  "pink",
                  "orange",
                  "purple",
                ].includes(tag.toLowerCase())
              );

              console.log(`[Highlights] Found color tag:`, colorTag);

              // Map color names to hex values
              const colorMap: Record<string, string> = {
                yellow: "#FFFF00",
                green: "#90EE90",
                blue: "#87CEEB",
                pink: "#FFB6C1",
                orange: "#FFA500",
                purple: "#DDA0DD",
              };

              const color = colorTag
                ? colorMap[colorTag.toLowerCase()]
                : "#FFFF00";

              console.log(`[Highlights] Using color:`, color);

              // Parse verses from the reference
              const verses: number[] = [];
              versesStr.split(",").forEach((part) => {
                const p = part.trim();
                if (!p) return;
                if (p.includes("-")) {
                  const [start, end] = p.split("-").map((s) => Number(s));
                  if (
                    !Number.isNaN(start) &&
                    !Number.isNaN(end) &&
                    end >= start
                  ) {
                    for (let i = start; i <= end; i++) verses.push(i);
                  }
                } else {
                  const n = Number(p);
                  if (!Number.isNaN(n)) verses.push(n);
                }
              });

              console.log(`[Highlights] Applying to verses:`, verses);

              // Apply highlight color to these verses
              verses.forEach((verseNum) => {
                newHighlights[verseNum] = color;
              });
            }
          }
        }
      });

      // Load local highlights (not saved to bookmarks)
      try {
        const localHighlightsStr = await AsyncStorage.getItem(
          LOCAL_HIGHLIGHTS_KEY
        );
        if (localHighlightsStr) {
          const localHighlights: Record<
            string,
            Record<number, string>
          > = JSON.parse(localHighlightsStr);
          const chapterKey = `${selectedBook}:${selectedChapter}`;
          if (localHighlights[chapterKey]) {
            console.log(
              `[Highlights] Loading local highlights for ${chapterKey}:`,
              localHighlights[chapterKey]
            );
            // Merge local highlights with bookmark highlights
            Object.entries(localHighlights[chapterKey]).forEach(
              ([verseNum, color]) => {
                newHighlights[Number(verseNum)] = color;
              }
            );
          }
        }
      } catch (e) {
        // ignore storage errors
        console.error(`[Highlights] Error loading local highlights:`, e);
      }

      console.log(`[Highlights] Final highlights:`, newHighlights);
      setHighlightedVerses(newHighlights);
    };

    loadHighlights();
  }, [selectedBook, selectedChapter, bookmarks]);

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

  // Helper functions for local highlights storage
  const saveLocalHighlight = async (verseNum: number, color: string) => {
    try {
      const localHighlightsStr = await AsyncStorage.getItem(
        LOCAL_HIGHLIGHTS_KEY
      );
      const localHighlights: Record<
        string,
        Record<number, string>
      > = localHighlightsStr ? JSON.parse(localHighlightsStr) : {};

      const chapterKey = `${selectedBook}:${selectedChapter}`;
      if (!localHighlights[chapterKey]) {
        localHighlights[chapterKey] = {};
      }

      localHighlights[chapterKey][verseNum] = color;
      await AsyncStorage.setItem(
        LOCAL_HIGHLIGHTS_KEY,
        JSON.stringify(localHighlights)
      );
    } catch (e) {
      console.error("Error saving local highlight:", e);
    }
  };

  const removeLocalHighlight = async (verseNum: number) => {
    try {
      const localHighlightsStr = await AsyncStorage.getItem(
        LOCAL_HIGHLIGHTS_KEY
      );
      if (!localHighlightsStr) return;

      const localHighlights: Record<
        string,
        Record<number, string>
      > = JSON.parse(localHighlightsStr);
      const chapterKey = `${selectedBook}:${selectedChapter}`;

      if (
        localHighlights[chapterKey] &&
        localHighlights[chapterKey][verseNum]
      ) {
        delete localHighlights[chapterKey][verseNum];

        // Clean up empty chapter entries
        if (Object.keys(localHighlights[chapterKey]).length === 0) {
          delete localHighlights[chapterKey];
        }

        await AsyncStorage.setItem(
          LOCAL_HIGHLIGHTS_KEY,
          JSON.stringify(localHighlights)
        );
      }
    } catch (e) {
      console.error("Error removing local highlight:", e);
    }
  };

  /**
   * Sync local highlights to backend bookmarks when connectivity is available.
   * Converts each chapter entry in LOCAL_HIGHLIGHTS_KEY into a single bookmark
   * payload (one bookmark per chapter key), then removes synced entries.
   */
  const syncLocalHighlightsIfAny = async () => {
    try {
      const raw = await AsyncStorage.getItem(LOCAL_HIGHLIGHTS_KEY);
      if (!raw) return;

      const local: Record<string, Record<number, string>> = JSON.parse(raw);
      const chapterKeys = Object.keys(local);
      if (chapterKeys.length === 0) return;

      // Check if we've already attempted sync recently to prevent duplicates
      const lastSyncTime = await AsyncStorage.getItem("sync_lastAttemptTime");
      const now = Date.now();
      if (lastSyncTime && now - Number(lastSyncTime) < 60000) {
        // 60 second cooldown (increased from 30)
        console.log("Skipping sync - attempted recently");
        return;
      }

      // Mark that we're attempting sync
      await AsyncStorage.setItem("sync_lastAttemptTime", String(now));

      // Load existing bookmarks once for the entire sync operation
      const existingBookmarks = await bookmarkService.getUserBookmarks();
      console.log(
        `[Sync] Found ${existingBookmarks.length} existing bookmarks`
      );

      for (const chapterKey of chapterKeys) {
        const verseMap = local[chapterKey]; // { verseNum: color }
        const [bookName, chapterStr] = chapterKey.split(":");
        const chapterNum = Number(chapterStr) || 0;

        const verseNums = Object.keys(verseMap)
          .map((n) => Number(n))
          .filter((n) => !Number.isNaN(n))
          .sort((a, b) => a - b);

        if (verseNums.length === 0) {
          // nothing to sync for this chapter
          delete local[chapterKey];
          continue;
        }

        // Build a reference like "Genesis 1:2,3,5"
        const reference = `${bookName} ${chapterNum}:${verseNums.join(",")}`;

        // Check if a bookmark with this EXACT reference already exists
        const duplicateExists = existingBookmarks.some(
          (bookmark) =>
            bookmark.reference === reference &&
            bookmark.category === "highlight"
        );

        if (duplicateExists) {
          console.log(
            `[Sync] Bookmark with reference "${reference}" already exists, marking as synced`
          );
          // Remove from local storage since it's already synced
          delete local[chapterKey];
          continue;
        }

        // Try to assemble some content. If the currently loaded chapter matches,
        // include verse text; otherwise fallback to verse numbers only.
        let content = verseNums.map((n) => `${n}.`).join(" ");
        if (bookName === selectedBook && chapterNum === selectedChapter) {
          const selectedVersesData = verses.filter((v) =>
            verseNums.includes(v.num)
          );
          if (selectedVersesData.length) {
            content = selectedVersesData
              .map((v) => `${v.num}. ${v.text}`)
              .join(" ");
          }
        }

        // Use first verse color as tag if available
        const firstColor = verseMap[verseNums[0]] ?? "#FFFF00";

        try {
          console.log(`[Sync] Creating bookmark for: ${reference}`);

          await bookmarkService.createBookmark({
            title: reference,
            content,
            reference,
            category: "highlight",
            tags: ["highlight", hexToColorName(firstColor) ?? "yellow"],
          });

          console.log(`[Sync] Successfully synced highlight: ${reference}`);

          // Remove from local storage only after successful sync
          delete local[chapterKey];
        } catch (err) {
          console.error(
            `[Sync] Failed to create bookmark for ${chapterKey}:`,
            err
          );
          // if create fails, keep local entry for retry later
        }
      }

      // Don't remove local highlights - keep them for persistence
      // Persist the local entries (they remain for offline access)
      await AsyncStorage.setItem(LOCAL_HIGHLIGHTS_KEY, JSON.stringify(local));

      // Refresh bookmarks cache if any were synced
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });

      // update simple sync metadata
      try {
        await AsyncStorage.setItem(
          "sync_lastBackendSyncTime",
          new Date().toISOString()
        );
      } catch {}
    } catch (e) {
      console.error("Error syncing local highlights:", e);
    }
  };

  // Listen for connectivity changes and attempt sync when we become online
  React.useEffect(() => {
    let syncInProgress = false;

    const performSync = async () => {
      if (syncInProgress) {
        console.log("Sync already in progress, skipping");
        return;
      }

      syncInProgress = true;
      try {
        await syncLocalHighlightsIfAny();
      } catch (e) {
        console.error("syncLocalHighlightsIfAny error:", e);
      } finally {
        syncInProgress = false;
      }
    };

    const setupNetworkMonitoring = async () => {
      // addEventListener is now synchronous
      const unsubscribe = SafeNetInfo.addEventListener((state: any) => {
        if (state.isConnected) {
          // attempt sync when we regain connectivity
          performSync();
        }
      });

      // also try a sync on mount if currently online (but only once)
      const currentState = await SafeNetInfo.fetch();
      if (currentState.isConnected) {
        performSync();
      }

      return unsubscribe;
    };

    let unsubscribe: any = null;
    setupNetworkMonitoring().then((unsub) => {
      unsubscribe = unsub;
    });

    return () => {
      if (unsubscribe) {
        unsubscribe.remove();
      }
    };
  }, []); // No dependencies - only run once on mount

  const scrollRef = useRef<ScrollView | null>(null);
  const verseRefs = useRef<Record<number, any>>({});

  // When selectedVerses changes (e.g. from nav params or user tap), scroll to first selection
  useEffect(() => {
    if (!selectedVerses || selectedVerses.length === 0) return;
    const first = selectedVerses[0];

    // Wait a tick for layout
    setTimeout(() => {
      try {
        const node = findNodeHandle(verseRefs.current[first]);
        const scrollNode = findNodeHandle(scrollRef.current);
        if (node && scrollNode && UIManager?.measureLayout) {
          UIManager.measureLayout(
            node,
            scrollNode,
            () => {},
            (x: number, y: number /*, width, height */) => {
              // Scroll leaving a small offset
              scrollRef.current?.scrollTo({
                y: Math.max(0, y - 24),
                animated: true,
              });
            }
          );
        }
      } catch (e) {
        // ignore measurement errors
      }
    }, 50);
  }, [selectedVerses]);

  // Share functions
  const handleShare = () => {
    console.log("Share button clicked, selectedVerses:", selectedVerses);
    if (!selectedVerses || selectedVerses.length === 0) {
      toast.info("No verses selected", "Select verses to share");
      return;
    }
    console.log("Opening share modal");
    setShowShareModal(true);
  };

  const shareAsText = async () => {
    try {
      const selectedVersesData = verses.filter((v) =>
        selectedVerses.includes(v.num)
      );
      const versesText = selectedVersesData
        .map((v) => `${v.num}. ${v.text}`)
        .join("\n");

      const reference = `${selectedBook} ${selectedChapter}:${selectedVerses.join(
        ","
      )}`;
      const shareText = `${reference}\n\n${versesText}\n\nShared from Comforter App`;

      const result = await Share.share({
        message: shareText,
        title: reference,
      });

      if (result.action === Share.sharedAction) {
        toast.success("Verses shared successfully");
      }
    } catch (error) {
      console.error("Error sharing:", error);
      toast.error("Failed to share verses");
    }
    setShowShareModal(false);
  };

  const shareAsLink = async () => {
    try {
      const versesParam = selectedVerses.join(",");
      const deepLink = Linking.createURL(
        `/(tabs)/scripture?book=${encodeURIComponent(
          selectedBook
        )}&chapter=${selectedChapter}&verses=${encodeURIComponent(versesParam)}`
      );

      const selectedVersesData = verses.filter((v) =>
        selectedVerses.includes(v.num)
      );
      const versesText = selectedVersesData
        .map((v) => `${v.num}. ${v.text}`)
        .join("\n");

      const reference = `${selectedBook} ${selectedChapter}:${selectedVerses.join(
        ","
      )}`;

      const sharePayload: any = {
        title: reference,
      };

      if (Platform.OS === "android") {
        sharePayload.message = `${reference}\n\n${versesText}\n\nOpen in Comforter: ${deepLink}`;
      } else {
        sharePayload.message = `${reference}\n\n${versesText}`;
        sharePayload.url = deepLink;
      }

      const result = await Share.share(sharePayload);
      if (result.action === Share.sharedAction) {
        toast.success("Link shared successfully");
      }
    } catch (error) {
      console.error("Error sharing link:", error);
      toast.error("Failed to share link");
    }
    setShowShareModal(false);
  };

  // Highlight functions
  const handleHighlight = () => {
    console.log("Highlight button clicked, selectedVerses:", selectedVerses);
    if (!selectedVerses || selectedVerses.length === 0) {
      toast.info("No verses selected", "Select verses to highlight");
      return;
    }
    console.log("Opening highlight modal");
    setShowHighlightModal(true);
  };

  const applyHighlight = (color: string) => {
    // Apply visual highlighting to selected verses
    const newHighlights = { ...highlightedVerses };
    selectedVerses.forEach((verseNum) => {
      newHighlights[verseNum] = color;
    });
    setHighlightedVerses(newHighlights);

    // Prepare data for potential saving
    const selectedVersesData = verses.filter((v) =>
      selectedVerses.includes(v.num)
    );
    const versesText = selectedVersesData
      .map((v) => `${v.num}. ${v.text}`)
      .join(" ");

    const reference = `${selectedBook} ${selectedChapter}:${selectedVerses.join(
      ","
    )}`;

    setPendingHighlightSave({
      verses: [...selectedVerses],
      color,
      reference,
      text: versesText,
    });

    // Close highlight modal and show save confirmation
    setShowHighlightModal(false);
    setShowSaveHighlightModal(true);

    // Clear verse selection
    setSelectedVerses([]);
    setLastSelectedVerse(null);
  };

  const saveHighlightToBookmarks = async () => {
    if (!pendingHighlightSave) return;

    try {
      // Check if a bookmark with this reference already exists to prevent duplicates
      const existingBookmarks = await bookmarkService.getUserBookmarks();
      const duplicateExists = existingBookmarks.some(
        (bookmark) =>
          bookmark.reference === pendingHighlightSave.reference &&
          bookmark.category === "highlight"
      );

      if (duplicateExists) {
        toast.info("This highlight is already saved to bookmarks");
        setShowSaveHighlightModal(false);
        setPendingHighlightSave(null);
        return;
      }

      await bookmarkService.createBookmark({
        title: pendingHighlightSave.reference,
        content: pendingHighlightSave.text,
        reference: pendingHighlightSave.reference,
        category: "highlight",
        // Use a semantic color name for the tag (loader expects names like 'yellow')
        tags: [
          "highlight",
          hexToColorName(pendingHighlightSave.color) ?? "yellow",
        ],
      });

      // Keep the highlights in local storage as well so they persist on navigation
      for (const verseNum of pendingHighlightSave.verses) {
        await saveLocalHighlight(verseNum, pendingHighlightSave.color);
      }

      // Invalidate bookmarks cache to refresh
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });

      toast.success("Highlighted verses saved to bookmarks");
    } catch (error) {
      console.error("Error saving highlight:", error);
      toast.error("Failed to save highlight");
    }

    setShowSaveHighlightModal(false);
    setPendingHighlightSave(null);
  };

  const discardHighlightSave = async () => {
    // Save the current highlights locally since user chose not to bookmark them
    if (pendingHighlightSave) {
      for (const verseNum of pendingHighlightSave.verses) {
        await saveLocalHighlight(verseNum, pendingHighlightSave.color);
      }
    }

    setShowSaveHighlightModal(false);
    setPendingHighlightSave(null);
    // Keep the visual highlighting - it's now persisted locally
  };

  // Font size functions
  const handleFontSizeChange = async (newFontSize: string) => {
    try {
      await userDataSyncService.saveUserPreferences({
        fontSize: newFontSize,
      });
      toast.success(`Font size changed to ${newFontSize}`);
      setShowFontSizeModal(false);
    } catch (error) {
      console.error("Error saving font size:", error);
      toast.error("Failed to save font size");
    }
  };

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
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => setShowTTSSettingsModal(true)}
          >
            <MaterialIcons
              name="settings-voice"
              size={22}
              color={colors.text}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => setShowFontSizeModal(true)}
          >
            <MaterialIcons name="format-size" size={22} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => router.push("../bookmarks")}
          >
            <Ionicons name="bookmark-outline" size={22} color={colors.text} />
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

      {/* Bottom Actions (moved below bible version) */}
      <View
        style={[
          styles.bottomBar,
          { borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <TouchableOpacity style={styles.bottomAction} onPress={handleHighlight}>
          <MaterialIcons name="edit" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Highlight
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.bottomAction} onPress={handleShare}>
          <Ionicons name="share-outline" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Share
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bottomAction}
          onPress={async () => {
            if (!selectedVerses || selectedVerses.length === 0) {
              toast.info("No verses selected", "Select verses");
              return;
            }

            try {
              // Find verse objects for selected numbers
              const toSave = verses.filter((v) =>
                selectedVerses.includes(v.num)
              );

              // Sort selected verses by number
              const sortedVerses = toSave.sort((a, b) => a.num - b.num);

              // Create a single combined bookmark
              const verseNums = sortedVerses.map((v) => v.num);

              // Create a smart verse range display
              let verseRange: string;
              if (verseNums.length === 1) {
                verseRange = verseNums[0].toString();
              } else {
                // Check if verses are consecutive
                const isConsecutive = verseNums.every(
                  (num, index) =>
                    index === 0 || num === verseNums[index - 1] + 1
                );

                if (isConsecutive && verseNums.length > 2) {
                  // Use range format for 3+ consecutive verses: "1-5"
                  verseRange = `${verseNums[0]}-${
                    verseNums[verseNums.length - 1]
                  }`;
                } else {
                  // Use comma-separated format for non-consecutive or 2 verses: "1,3,5" or "1,2"
                  verseRange = verseNums.join(",");
                }
              }

              const verseReference = `${selectedBook} ${selectedChapter}:${verseRange}`;
              const combinedText = sortedVerses
                .map((v) => `${v.num}. ${v.text}`)
                .join(" ");

              const result = await bookmarkService.createBookmark({
                title: verseReference,
                content: combinedText,
                reference: verseReference,
                category: "verse",
                tags: [
                  selectedBook,
                  `Chapter ${selectedChapter}`,
                  `${verseNums.length} verses`,
                ],
              });

              if (result) {
                // Invalidate bookmarks cache to refresh the list
                queryClient.invalidateQueries({ queryKey: ["bookmarks"] });

                const verseCountText =
                  verseNums.length === 1 ? "verse" : "verses";
                toast.success(
                  `${verseNums.length} ${verseCountText} bookmarked as "${verseReference}"`,
                  "Saved"
                );
                // clear selection
                setSelectedVerses([]);
                setLastSelectedVerse(null);
              } else {
                toast.error("Failed to save bookmark", "Save Failed");
              }
            } catch (e) {
              console.error("Error saving verse:", e);
              toast.error("Error saving verse", "Save Failed");
            }
          }}
        >
          <MaterialIcons name="bookmark" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Bookmark
          </Text>
        </TouchableOpacity>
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
            Explain
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bottomAction}
          activeOpacity={0.7}
          onPress={async () => {
            // Always play from the beginning of the chapter (verse 1)
            // If verses are selected, still start from verse 1 but highlight selected ones
            const allVerses = verses;

            if (allVerses.length === 0) {
              toast.info("No verses to play", "TTS");
              return;
            }

            // Check if TTS is available before attempting playback
            const ttsAvailable = await tts.isAvailable();
            if (!ttsAvailable) {
              console.log("[Scripture] TTS not available on this platform");
              toast.error(
                "Text-to-Speech is not available on this device. This feature requires a development build with native modules.",
                "TTS Unavailable"
              );
              return;
            }

            // Stop any current playback first
            tts.stop();

            // Prepare verses for TTS
            const ttsVerses = allVerses.map((v) => ({
              num: v.num,
              text: v.text,
            }));

            // Always start from the beginning (index 0)
            tts.play(ttsVerses, 0);

            toast.success(
              `Playing chapter from verse 1 (${allVerses.length} verses total)`,
              "TTS Started"
            );
          }}
        >
          <MaterialIcons name="play-arrow" size={22} color={colors.primary} />
          <Text style={[styles.bottomActionText, { color: colors.primary }]}>
            Listen
          </Text>
        </TouchableOpacity>
      </View>

      {/* TTS Mini Audio Controller */}
      <MiniAudioController
        onSettingsPress={() => setShowTTSSettingsModal(true)}
      />

      {/* Scripture Content */}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 24 }}
      >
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
                ref={(el) => {
                  verseRefs.current[v.num] = el;
                  return;
                }}
                key={v.num}
                activeOpacity={0.8}
                onPress={() => {
                  // If verse is currently selected -> deselect
                  if (selectedVerses.includes(v.num)) {
                    const next = selectedVerses.filter((n) => n !== v.num);
                    setSelectedVerses(next);
                    if (lastSelectedVerse === v.num) {
                      setLastSelectedVerse(
                        next.length ? next[next.length - 1] : null
                      );
                    }
                    return;
                  }

                  // If verse is highlighted but not selected -> remove highlight (toggle off)
                  if (highlightedVerses[v.num]) {
                    const nextHighlights = { ...highlightedVerses };
                    delete nextHighlights[v.num];
                    setHighlightedVerses(nextHighlights);

                    // Remove from local storage as well
                    removeLocalHighlight(v.num);

                    // keep selection as-is
                    return;
                  }

                  // Otherwise select verse (append) and mark as last selected
                  setSelectedVerses((prev) => {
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
                    : tts.currentVerseNum === v.num
                    ? [
                        styles.verseHighlight,
                        {
                          backgroundColor: colors.accent + "20", // Light accent for currently playing
                          borderColor: colors.accent,
                          borderWidth: 2,
                        },
                      ]
                    : highlightedVerses[v.num]
                    ? [
                        styles.verseHighlight,
                        {
                          backgroundColor: highlightedVerses[v.num] + "40", // 25% opacity
                          borderColor: highlightedVerses[v.num],
                          borderWidth: 1,
                        },
                      ]
                    : undefined
                }
              >
                <Text
                  style={[
                    styles.verse,
                    {
                      color: colors.text,
                      fontSize: fontSizeValue,
                      lineHeight: fontSizeValue * 1.65, // Dynamic line height based on font size
                    },
                  ]}
                >
                  <Text style={styles.verseNum}>{v.num} </Text>
                  {v.text}
                </Text>
                {/* per-verse inline actions removed in favor of bottom-bar actions */}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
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

      {/* Share Modal */}
      <Modal
        visible={showShareModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowShareModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Share Verses
            </Text>
            <Text style={[styles.modalMessage, { color: colors.secondary }]}>
              {selectedBook} {selectedChapter}:{selectedVerses.join(",")}
            </Text>
            <View style={styles.shareOptions}>
              <TouchableOpacity
                style={[
                  styles.shareOption,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
                onPress={shareAsText}
              >
                <Ionicons
                  name="text-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text style={[styles.shareOptionText, { color: colors.text }]}>
                  Share as Text
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.shareOption,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
                onPress={shareAsLink}
              >
                <Ionicons
                  name="link-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text style={[styles.shareOptionText, { color: colors.text }]}>
                  Share with Link
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[
                styles.cancelButton,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setShowShareModal(false)}
            >
              <Text style={[styles.cancelButtonText, { color: colors.text }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Highlight Color Modal */}
      <Modal
        visible={showHighlightModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowHighlightModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Choose Highlight Color
            </Text>
            <Text style={[styles.modalMessage, { color: colors.secondary }]}>
              {selectedBook} {selectedChapter}:{selectedVerses.join(",")}
            </Text>
            <View style={styles.colorOptions}>
              {highlightColors.map((color) => (
                <TouchableOpacity
                  key={color.value}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color.value },
                    selectedHighlightColor === color.value &&
                      styles.selectedColorOption,
                  ]}
                  onPress={() => {
                    setSelectedHighlightColor(color.value);
                    applyHighlight(color.value);
                  }}
                >
                  <Text style={styles.colorOptionText}>{color.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[
                styles.cancelButton,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setShowHighlightModal(false)}
            >
              <Text style={[styles.cancelButtonText, { color: colors.text }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Save Highlight Confirmation Modal */}
      <Modal
        visible={showSaveHighlightModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSaveHighlightModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Save Highlight?
            </Text>
            <Text style={[styles.modalMessage, { color: colors.secondary }]}>
              Do you want to save these highlighted verses to your bookmarks?
            </Text>
            {pendingHighlightSave && (
              <Text
                style={[
                  styles.modalMessage,
                  { color: colors.text, fontSize: 14, marginBottom: 10 },
                ]}
              >
                {pendingHighlightSave.reference}
              </Text>
            )}
            <View style={styles.shareOptions}>
              <TouchableOpacity
                style={[
                  styles.shareOption,
                  {
                    backgroundColor: colors.primary + "20",
                    borderColor: colors.primary,
                  },
                ]}
                onPress={saveHighlightToBookmarks}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text style={[styles.shareOptionText, { color: colors.text }]}>
                  Save to Bookmarks
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.shareOption,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
                onPress={discardHighlightSave}
              >
                <Ionicons
                  name="close-outline"
                  size={24}
                  color={colors.secondary}
                />
                <Text style={[styles.shareOptionText, { color: colors.text }]}>
                  Keep Highlight Only
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Font Size Modal */}
      <Modal
        visible={showFontSizeModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowFontSizeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Font Size
            </Text>
            <Text style={[styles.modalMessage, { color: colors.secondary }]}>
              Choose your preferred text size for reading
            </Text>
            <View style={styles.fontSizeOptions}>
              {fontSizeOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.fontSizeOption,
                    {
                      backgroundColor: colors.background,
                      borderColor:
                        fontSize === option.value
                          ? colors.primary
                          : colors.border,
                      borderWidth: fontSize === option.value ? 2 : 1,
                    },
                  ]}
                  onPress={() => handleFontSizeChange(option.value)}
                >
                  <Text
                    style={[
                      styles.fontSizeOptionText,
                      {
                        color:
                          fontSize === option.value
                            ? colors.primary
                            : colors.text,
                        fontSize: option.size,
                        fontWeight: fontSize === option.value ? "600" : "400",
                      },
                    ]}
                  >
                    {fontSize === option.value
                      ? `✓ ${option.name}`
                      : option.name}
                  </Text>
                  <Text
                    style={[
                      styles.fontSizePreview,
                      {
                        color: colors.secondary,
                        fontSize: option.size,
                      },
                    ]}
                  >
                    Sample Text
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[
                styles.cancelButton,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setShowFontSizeModal(false)}
            >
              <Text style={[styles.cancelButtonText, { color: colors.text }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* TTS Settings Modal */}
      <TtsSettings
        visible={showTTSSettingsModal}
        onClose={() => setShowTTSSettingsModal(false)}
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 24,
    margin: 20,
    maxWidth: 400,
    width: "90%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 12,
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 16,
    marginBottom: 20,
    textAlign: "center",
    opacity: 0.7,
  },
  shareOptions: {
    flexDirection: "column",
    gap: 12,
    marginBottom: 20,
  },
  shareOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e9ecef",
    gap: 12,
  },
  shareOptionText: {
    fontSize: 16,
    fontWeight: "500",
  },
  colorOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
    justifyContent: "center",
  },
  colorOption: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "transparent",
    minWidth: 80,
    alignItems: "center",
  },
  selectedColorOption: {
    borderColor: "#000",
    borderWidth: 2,
  },
  colorOptionText: {
    fontSize: 14,
    fontWeight: "600",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  cancelButton: {
    padding: 16,
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e9ecef",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#666",
  },
  fontSizeOptions: {
    flexDirection: "column",
    gap: 12,
    marginBottom: 20,
  },
  fontSizeOption: {
    padding: 16,
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e9ecef",
    alignItems: "center",
  },
  fontSizeOptionText: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 4,
  },
  fontSizePreview: {
    opacity: 0.7,
  },
  headerButton: {
    padding: 8,
  },
});
