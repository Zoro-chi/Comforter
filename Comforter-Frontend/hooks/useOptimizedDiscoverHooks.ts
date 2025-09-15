import { useState, useEffect, useCallback, useMemo } from "react";

// Custom hook for debounced search to reduce API calls
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// Hook for optimized search with debouncing
export function useOptimizedSearch(searchHook: any, delay: number = 500) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearchText = useDebounce(searchInput, delay);

  const {
    searchResults: rawResults,
    loading,
    loadingMore,
    error,
    hasSearched,
    hasMore,
    search,
    loadMore,
    clearSearch,
  } = searchHook;

  // Trigger search when debounced value changes
  useEffect(() => {
    if (debouncedSearchText.trim()) {
      search(debouncedSearchText.trim());
    } else {
      clearSearch();
    }
  }, [debouncedSearchText, search, clearSearch]);

  // Memoize search results to prevent unnecessary re-renders
  const searchResults = useMemo(() => rawResults, [rawResults]);

  const handleSearchInputChange = useCallback((text: string) => {
    setSearchInput(text);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchInput("");
    clearSearch();
  }, [clearSearch]);

  return {
    searchInput,
    searchResults,
    loading,
    loadingMore,
    error,
    hasSearched,
    hasMore,
    loadMore,
    handleSearchInputChange,
    handleClearSearch,
  };
}

// Hook for optimized bookmark management
export function useOptimizedBookmarks(bookmarkService: any, user: any) {
  const [likedVerses, setLikedVerses] = useState<Set<string>>(new Set());
  const [bookmarksLoaded, setBookmarksLoaded] = useState(false);
  const [bookmarksCache, setBookmarksCache] = useState<any[]>([]);

  // Load bookmarks with caching
  const loadBookmarks = useCallback(async () => {
    if (!user || bookmarksLoaded) return;

    try {
      const bookmarks = await bookmarkService.getUserBookmarks();
      setBookmarksCache(bookmarks);

      const bookmarkedReferences = new Set<string>(
        bookmarks
          .filter(
            (bookmark: any) =>
              bookmark.category === "verse" && bookmark.reference
          )
          .map((bookmark: any) => bookmark.reference as string)
      );

      setLikedVerses(bookmarkedReferences);
      setBookmarksLoaded(true);
    } catch (error) {
      console.error("Error loading bookmarks:", error);
      setBookmarksLoaded(true);
    }
  }, [user, bookmarksLoaded, bookmarkService]);

  // Optimized like handler with local cache update
  const handleLikeVerse = useCallback(
    async (
      verse: any,
      onSuccess?: (message: string) => void,
      onError?: (message: string) => void
    ) => {
      if (!user) return false;

      const verseReference = verse.reference;
      const isLiked = likedVerses.has(verseReference);

      try {
        if (isLiked) {
          // Find bookmark in cache to avoid API call
          const bookmarkToDelete = bookmarksCache.find(
            (bookmark) =>
              bookmark.reference === verseReference &&
              bookmark.category === "verse"
          );

          if (bookmarkToDelete) {
            await bookmarkService.deleteBookmark(bookmarkToDelete.id);
            // Update cache
            setBookmarksCache((prev) =>
              prev.filter((b) => b.id !== bookmarkToDelete.id)
            );
          }

          setLikedVerses((prev) => {
            const newSet = new Set(prev);
            newSet.delete(verseReference);
            return newSet;
          });

          onSuccess?.("Removed from bookmarks");
        } else {
          const newBookmark = await bookmarkService.bookmarkVerse(
            verseReference,
            verse.text,
            `Bookmarked from Discover - ${verse.testament}`
          );

          // Update cache
          setBookmarksCache((prev) => [...prev, newBookmark]);
          setLikedVerses((prev) => new Set([...prev, verseReference]));
          onSuccess?.("Added to bookmarks");
        }

        return true;
      } catch (error) {
        console.error("Error bookmarking verse:", error);
        onError?.("Failed to bookmark verse");
        return false;
      }
    },
    [user, likedVerses, bookmarksCache, bookmarkService]
  );

  // Reset when user changes
  useEffect(() => {
    setBookmarksLoaded(false);
    setBookmarksCache([]);
  }, [user?.id]);

  // Load bookmarks when needed
  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  return {
    likedVerses,
    handleLikeVerse,
    bookmarksLoaded,
  };
}
