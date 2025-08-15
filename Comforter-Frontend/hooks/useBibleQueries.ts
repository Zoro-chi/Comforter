import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { bibleService } from "@/services/bibleService";

export function useBooks(translation = "KJV") {
  return useQuery({
    queryKey: ["books", translation],
    queryFn: () => bibleService.fetchBooks(translation),
    staleTime: 1000 * 60 * 60, // books are static-ish
  });
}

export function useChapters(book: string, translation = "KJV") {
  return useQuery({
    queryKey: ["chapters", translation, book],
    queryFn: () => bibleService.fetchChaptersByBook(translation, book),
    enabled: !!book,
    staleTime: 1000 * 60 * 60,
  });
}

export function useVerses(book: string, chapter: number, translation = "KJV") {
  const qc = useQueryClient();

  // Debug logging
  React.useEffect(() => {
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[useVerses] called with:", { book, chapter, translation });
      console.log("[useVerses] enabled:", !!book && !!chapter);
    }
  }, [book, chapter, translation]);

  // Get chapters data to know valid range for prefetching
  const { data: chaptersData } = useChapters(book, translation);

  // prefetch adjacent chapters for snappy nav (but only if they exist)
  React.useEffect(() => {
    if (!book || !chapter) return;

    // Extract valid chapter numbers from chapters data
    let validChapters: number[] = [];
    if (Array.isArray(chaptersData)) {
      validChapters = chaptersData.map((c: any) => {
        if (typeof c === "number") return c;
        return Number(c.chapter ?? c.number ?? c.id ?? 0);
      });
    } else if (chaptersData && Array.isArray((chaptersData as any).response)) {
      validChapters = (chaptersData as any).response.map((c: any) => {
        if (typeof c === "number") return c;
        return Number(c.chapter ?? c.number ?? c.id ?? 0);
      });
    }

    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[useVerses] valid chapters for prefetch:", validChapters);
    }

    // Only prefetch if we know valid chapters and the target chapter exists
    if (validChapters.length > 0) {
      const nextChapter = chapter + 1;
      const prevChapter = chapter - 1;

      if (validChapters.includes(nextChapter)) {
        console.log("[useVerses] prefetching next chapter:", nextChapter);
        qc.prefetchQuery({
          queryKey: ["verses", translation, book, nextChapter],
          queryFn: () =>
            bibleService.fetchVersesByBookChapter(
              translation,
              book,
              nextChapter
            ),
        });
      }

      if (prevChapter > 0 && validChapters.includes(prevChapter)) {
        console.log("[useVerses] prefetching prev chapter:", prevChapter);
        qc.prefetchQuery({
          queryKey: ["verses", translation, book, prevChapter],
          queryFn: () =>
            bibleService.fetchVersesByBookChapter(
              translation,
              book,
              prevChapter
            ),
        });
      }
    }
  }, [book, chapter, qc, translation, chaptersData]);

  const result = useQuery({
    queryKey: ["verses", translation, book, chapter],
    queryFn: () =>
      bibleService.fetchVersesByBookChapter(translation, book, chapter),
    enabled: !!book && !!chapter,
    staleTime: 1000 * 60 * 5,
  });

  // Debug logging for result
  React.useEffect(() => {
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[useVerses] result:", {
        data: result.data,
        isLoading: result.isLoading,
        isError: result.isError,
        error: result.error,
      });
    }
  }, [result.data, result.isLoading, result.isError, result.error]);

  return result;
}
