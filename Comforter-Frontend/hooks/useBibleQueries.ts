import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { bibleService } from "@/services/bibleService";
import { usePreferredTranslation } from "./useUserPreferences";

export function useBooks(translation?: string) {
  const preferredTranslation = usePreferredTranslation();
  const activeTranslation = translation || preferredTranslation;

  return useQuery({
    queryKey: ["books", activeTranslation],
    queryFn: () => bibleService.fetchBooks(activeTranslation),
    staleTime: 1000 * 60 * 10, // 10 minutes
  });
}

export function useChapters(book: string, translation?: string) {
  const preferredTranslation = usePreferredTranslation();
  const activeTranslation = translation || preferredTranslation;

  return useQuery({
    queryKey: ["chapters", activeTranslation, book],
    queryFn: () => bibleService.fetchChaptersByBook(activeTranslation, book),
    enabled: !!book,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });
}

export function useVerses(book: string, chapter: number, translation?: string) {
  const preferredTranslation = usePreferredTranslation();
  const activeTranslation = translation || preferredTranslation;
  const qc = useQueryClient();

  // Debug logging
  React.useEffect(() => {
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[useVerses] called with:", {
        book,
        chapter,
        activeTranslation,
      });
      console.log("[useVerses] enabled:", !!book && !!chapter);
    }
  }, [book, chapter, activeTranslation]);

  // Get chapters data to know valid range for prefetching
  const { data: chaptersData } = useChapters(book, activeTranslation);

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
          queryKey: ["verses", activeTranslation, book, nextChapter],
          queryFn: () =>
            bibleService.fetchVersesByBookChapter(
              activeTranslation,
              book,
              nextChapter
            ),
        });
      }

      if (prevChapter > 0 && validChapters.includes(prevChapter)) {
        console.log("[useVerses] prefetching prev chapter:", prevChapter);
        qc.prefetchQuery({
          queryKey: ["verses", activeTranslation, book, prevChapter],
          queryFn: () =>
            bibleService.fetchVersesByBookChapter(
              activeTranslation,
              book,
              prevChapter
            ),
        });
      }
    }
  }, [book, chapter, qc, activeTranslation, chaptersData]);

  const result = useQuery({
    queryKey: ["verses", activeTranslation, book, chapter],
    queryFn: () =>
      bibleService.fetchVersesByBookChapter(activeTranslation, book, chapter),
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
