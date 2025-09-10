import { useState, useEffect } from "react";
import { bibleService } from "@/services/bibleService";
import { BOOK_ID_TO_NAME } from "@/utils/bibleUtils";

interface VerseContent {
  id: number;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  verse_text: string;
  translation: string;
}

interface BibleReference {
  book: string;
  chapter: number;
  verse?: number;
}

// Parse Bible references like "Genesis 1:1", "John 3:16", "Psalms 23"
function parseBibleReference(reference: string): BibleReference | null {
  if (!reference) return null;

  const normalizedRef = reference.trim();

  // Pattern: Book Chapter:Verse or Book Chapter
  const referencePattern =
    /^(\d?\s*[a-zA-Z]+(?:\s+[a-zA-Z]+)*)\s+(\d+)(?::(\d+))?$/i;
  const match = normalizedRef.match(referencePattern);

  if (!match) return null;

  const [, bookName, chapterStr, verseStr] = match;
  const chapter = parseInt(chapterStr, 10);
  const verse = verseStr ? parseInt(verseStr, 10) : undefined;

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

export const useVerseContent = (
  reference: string,
  translation: string = "KJV"
) => {
  const [verseContent, setVerseContent] = useState<VerseContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchVerseContent = async () => {
      if (!reference) {
        setVerseContent(null);
        return;
      }

      console.log("[useVerseContent] Fetching verse for reference:", reference);
      setLoading(true);
      setError(null);

      try {
        const parsedRef = parseBibleReference(reference);
        console.log("[useVerseContent] Parsed reference:", parsedRef);

        if (!parsedRef) {
          setError("Invalid Bible reference format");
          setVerseContent(null);
          return;
        }

        const correctBookName = getCorrectBookName(parsedRef.book);
        console.log("[useVerseContent] Correct book name:", correctBookName);

        if (!correctBookName) {
          setError("Book not found");
          setVerseContent(null);
          return;
        }

        console.log(
          "[useVerseContent] Fetching verses for:",
          correctBookName,
          parsedRef.chapter,
          translation
        );

        const response = await bibleService.fetchVersesByBookChapter(
          translation,
          correctBookName,
          parsedRef.chapter
        );

        console.log("[useVerseContent] API response:", response);

        let verses = Array.isArray(response)
          ? response
          : response.response || response.verses || [];
        console.log("[useVerseContent] Verses array:", verses);

        // Filter by specific verse if specified
        if (parsedRef.verse) {
          verses = verses.filter((verse: any) => {
            const verseNum = verse.verse || verse.verse_number;
            return verseNum === parsedRef.verse;
          });
          console.log("[useVerseContent] Filtered verses:", verses);
        }

        if (verses.length > 0) {
          const verse = verses[0];
          console.log("[useVerseContent] Selected verse:", verse);
          setVerseContent({
            id: verse.id,
            book_id: verse.book_id,
            book_name: correctBookName,
            chapter: verse.chapter || verse.chapter_number,
            verse: verse.verse || verse.verse_number,
            verse_text: verse.verse_text || verse.text,
            translation: verse.translation || translation,
          });
        } else {
          setError("Verse not found");
          setVerseContent(null);
        }
      } catch (err) {
        console.error("[useVerseContent] Error fetching verse:", err);
        setError(err instanceof Error ? err.message : "Failed to fetch verse");
        setVerseContent(null);
      } finally {
        setLoading(false);
      }
    };

    fetchVerseContent();
  }, [reference, translation]);

  return { verseContent, loading, error };
};
