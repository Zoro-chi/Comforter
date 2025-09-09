import { useState, useCallback, useEffect } from "react";
import { bibleService } from "@/services/bibleService";
import { aiService } from "@/services/aiService";
import type { ScriptureSearchRequest } from "@/services";
import {
  getBookName,
  BOOK_ID_TO_NAME,
  determineTestament,
} from "@/utils/bibleUtils";

interface SearchResult {
  id: number;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  verse_text: string;
  translation?: string;
}

interface BibleReference {
  book: string;
  chapter: number;
  verse?: number;
  endVerse?: number;
}

interface UseSearchProps {
  useAISearch?: boolean;
  translation?: string;
  limit?: number;
}

// Parse Bible references like "Genesis 1:1", "John 3:16-17", "Psalms 23"
function parseBibleReference(query: string): BibleReference | null {
  // Normalize query: trim whitespace and handle common variations
  const normalizedQuery = query.trim();

  // Pattern: Book Chapter:Verse(-EndVerse)
  // Examples: "Genesis 1:1", "John 3:16-17", "1 Corinthians 13:4-8"
  const referencePattern =
    /^(\d?\s*[a-zA-Z]+(?:\s+[a-zA-Z]+)*)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/i;
  const match = normalizedQuery.match(referencePattern);

  if (!match) return null;

  const [, bookName, chapterStr, verseStr, endVerseStr] = match;
  const chapter = parseInt(chapterStr, 10);
  const verse = verseStr ? parseInt(verseStr, 10) : undefined;
  const endVerse = endVerseStr ? parseInt(endVerseStr, 10) : undefined;

  // Validate that the book name exists in our mapping
  const normalizedBookName = bookName.trim();
  const bookExists = Object.values(BOOK_ID_TO_NAME).some(
    (name) => name.toLowerCase() === normalizedBookName.toLowerCase()
  );

  if (!bookExists) return null;

  return {
    book: normalizedBookName,
    chapter,
    verse,
    endVerse,
  };
}

// Get the correct book name from our mapping (case-insensitive)
function getCorrectBookName(inputName: string): string | null {
  const normalized = inputName.toLowerCase();
  for (const bookName of Object.values(BOOK_ID_TO_NAME)) {
    if (bookName.toLowerCase() === normalized) {
      return bookName;
    }
  }
  return null;
}

// Fetch verses by Bible reference
async function fetchVersesByReference(
  reference: BibleReference,
  translation: string
): Promise<SearchResult[]> {
  const correctBookName = getCorrectBookName(reference.book);
  if (!correctBookName) {
    console.warn("[useSearch] Book not found:", reference.book);
    return [];
  }

  try {
    const response = await bibleService.fetchVersesByBookChapter(
      translation,
      correctBookName,
      reference.chapter
    );

    let verses = Array.isArray(response) ? response : response.verses || [];

    // Filter by specific verse(s) if specified
    if (reference.verse) {
      verses = verses.filter((verse: any) => {
        const verseNum = verse.verse || verse.verse_number;
        if (reference.endVerse) {
          return verseNum >= reference.verse! && verseNum <= reference.endVerse;
        }
        return verseNum === reference.verse;
      });
    }

    // Transform to SearchResult format
    return verses.map((verse: any) => ({
      id: verse.id,
      book_id: verse.book_id,
      book_name: getBookName(verse.book_id),
      chapter: verse.chapter || verse.chapter_number,
      verse: verse.verse || verse.verse_number,
      verse_text: verse.verse_text || verse.text,
      translation: verse.translation,
    }));
  } catch (error) {
    console.error("[useSearch] Error fetching verses by reference:", error);
    return [];
  }
}

export const useSearch = ({
  useAISearch = false,
  translation = "KJV",
  limit = 20,
}: UseSearchProps = {}) => {
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentQuery, setCurrentQuery] = useState("");

  const search = useCallback(
    async (query: string, page: number = 1, isLoadMore: boolean = false) => {
      if (!query.trim()) {
        setSearchResults([]);
        setHasSearched(false);
        setCurrentQuery("");
        setCurrentPage(1);
        setHasMore(true);
        return;
      }

      if (isLoadMore) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setCurrentQuery(query);
        setCurrentPage(1);
      }

      setError(null);
      setHasSearched(true);

      try {
        let results: SearchResult[] = [];

        // First, try to parse as Bible reference (only for fresh searches, not pagination)
        const bibleRef = parseBibleReference(query);
        if (bibleRef && !isLoadMore) {
          // For Bible references, fetch directly from the verses API
          console.log("[useSearch] Detected Bible reference:", bibleRef);
          results = await fetchVersesByReference(bibleRef, translation);

          if (results.length > 0) {
            // Reference search successful, use these results
            setSearchResults(results);
            setCurrentPage(1);
            setHasMore(false); // No pagination needed for specific references
            setLoading(false);
            setLoadingMore(false);
            return;
          }
          // If reference search failed, fall through to text search
          console.log(
            "[useSearch] Reference search failed, falling back to text search"
          );
        }

        if (useAISearch) {
          // Use AI-powered search
          const searchRequest: ScriptureSearchRequest = {
            query: query.trim(),
            limit,
            context: "biblical search and discovery",
          };

          const aiResults = await aiService.searchScripture(searchRequest);

          // Transform AI results to our format
          if (aiResults && Array.isArray(aiResults.verses)) {
            results = aiResults.verses.map((verse: any, index: number) => ({
              id: `ai-${index}`,
              book_name: verse.book || "Unknown",
              chapter: verse.chapter || 0,
              verse: verse.verse || 0,
              text: verse.text || verse.content || "",
              reference:
                verse.reference ||
                `${verse.book} ${verse.chapter}:${verse.verse}`,
              testament: determineTestament(verse.book || ""),
            }));
          }
        } else {
          // Use regular Bible search
          const searchResponse = await bibleService.searchBible(
            query.trim(),
            translation,
            page,
            limit
          );

          // Transform Bible search results to our format
          if (
            searchResponse?.response &&
            Array.isArray(searchResponse.response)
          ) {
            results = searchResponse.response.map(
              (verse: any, index: number) => {
                const bookName = getBookName(verse.book_id);
                return {
                  id: verse.verse_id?.toString() || `search-${index}`,
                  verse_id: verse.verse_id,
                  book_name: bookName,
                  chapter: verse.chapter || 0,
                  verse: verse.verse || 0,
                  text: verse.text || verse.content || "",
                  reference: `${bookName} ${verse.chapter}:${verse.verse}`,
                  testament: determineTestament(bookName),
                };
              }
            );
          }
        }

        // Update results based on whether we're loading more or starting fresh
        if (isLoadMore) {
          setSearchResults((prev) => [...prev, ...results]);
          setCurrentPage(page);
        } else {
          setSearchResults(results);
          setCurrentPage(1);
        }

        // Check if there are more results (simplified check - if we got fewer than limit, no more)
        setHasMore(results.length >= limit);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Search failed";
        setError(errorMessage);
        if (!isLoadMore) {
          setSearchResults([]);
        }
        console.error("Search error:", err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [useAISearch, translation, limit]
  );

  const clearSearch = useCallback(() => {
    setSearchResults([]);
    setError(null);
    setHasSearched(false);
    setCurrentQuery("");
    setCurrentPage(1);
    setHasMore(true);
  }, []);

  const loadMore = useCallback(() => {
    if (!loadingMore && hasMore && currentQuery.trim()) {
      search(currentQuery, currentPage + 1, true);
    }
  }, [loadingMore, hasMore, currentQuery, currentPage, search]);

  return {
    searchResults,
    loading,
    loadingMore,
    error,
    hasSearched,
    hasMore,
    search,
    loadMore,
    clearSearch,
  };
};

export default useSearch;
