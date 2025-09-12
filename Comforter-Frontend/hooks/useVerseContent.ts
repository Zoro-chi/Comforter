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
  endVerse?: number;
}

// Parse Bible references like "Genesis 1:1", "John 3:16-17", "Psalms 23:1-6"
function parseBibleReference(reference: string): BibleReference | null {
  if (!reference) return null;

  const normalizedRef = reference.trim();
  console.log("[useVerseContent] Parsing reference:", normalizedRef);

  // Pattern: Book Chapter:Verse(-EndVerse) or Book Chapter
  const referencePattern =
    /^(\d?\s*[a-zA-Z]+(?:\s+[a-zA-Z]+)*)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/i;
  const match = normalizedRef.match(referencePattern);

  console.log("[useVerseContent] Regex match result:", match);
  if (!match) return null;

  const [, bookName, chapterStr, verseStr, endVerseStr] = match;
  const chapter = parseInt(chapterStr, 10);
  const verse = verseStr ? parseInt(verseStr, 10) : undefined;
  const endVerse = endVerseStr ? parseInt(endVerseStr, 10) : undefined;

  console.log("[useVerseContent] Extracted parts:", {
    bookName,
    chapter,
    verse,
    endVerse,
  });

  // Validate that the book name exists in our mapping (with alias support)
  const normalizedBookName = bookName.trim();
  console.log("[useVerseContent] Looking for book:", normalizedBookName);

  const correctBookName = getCorrectBookName(normalizedBookName);
  console.log("[useVerseContent] Correct book name:", correctBookName);

  if (!correctBookName) return null;

  return {
    book: correctBookName,
    chapter,
    verse,
    endVerse,
  };
}

// Book name aliases to handle common variations
const BOOK_ALIASES: { [key: string]: string } = {
  psalm: "Psalms",
  psalms: "Psalms",
  "song of songs": "Song of Solomon",
  "song of solomon": "Song of Solomon",
  "1 sam": "1 Samuel",
  "2 sam": "2 Samuel",
  "1 kings": "1 Kings",
  "2 kings": "2 Kings",
  "1 chron": "1 Chronicles",
  "2 chron": "2 Chronicles",
  "1 cor": "1 Corinthians",
  "2 cor": "2 Corinthians",
  "1 thess": "1 Thessalonians",
  "2 thess": "2 Thessalonians",
  "1 tim": "1 Timothy",
  "2 tim": "2 Timothy",
  "1 pet": "1 Peter",
  "2 pet": "2 Peter",
  "1 john": "1 John",
  "2 john": "2 John",
  "3 john": "3 John",
  rev: "Revelation",
};

// Get the correct book name from our mapping (case-insensitive)
function getCorrectBookName(inputName: string): string | null {
  const normalized = inputName.toLowerCase();
  console.log("[useVerseContent] Normalizing book name:", normalized);

  // First check aliases
  if (BOOK_ALIASES[normalized]) {
    console.log(
      "[useVerseContent] Found alias mapping:",
      normalized,
      "->",
      BOOK_ALIASES[normalized]
    );
    return BOOK_ALIASES[normalized];
  }

  // Then check exact matches
  for (const bookName of Object.values(BOOK_ID_TO_NAME)) {
    if (bookName.toLowerCase() === normalized) {
      console.log("[useVerseContent] Found exact match:", bookName);
      return bookName;
    }
  }

  console.log("[useVerseContent] No book name found for:", inputName);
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

        // Filter by specific verse(s) if specified
        if (parsedRef.verse) {
          verses = verses.filter((verse: any) => {
            const verseNum = verse.verse || verse.verse_number;
            if (parsedRef.endVerse) {
              // Handle verse range (e.g., 1-6)
              return (
                verseNum >= parsedRef.verse! && verseNum <= parsedRef.endVerse
              );
            } else {
              // Handle single verse
              return verseNum === parsedRef.verse;
            }
          });
          console.log("[useVerseContent] Filtered verses:", verses);
        }

        if (verses.length > 0) {
          // For verse ranges, combine the text from all verses
          if (parsedRef.endVerse && verses.length > 1) {
            const combinedText = verses
              .map(
                (v: any) =>
                  `${v.verse || v.verse_number}. ${v.verse_text || v.text}`
              )
              .join(" ");

            console.log(
              "[useVerseContent] Combined verse range:",
              combinedText
            );
            setVerseContent({
              id: verses[0].id,
              book_id: verses[0].book_id,
              book_name: correctBookName,
              chapter: verses[0].chapter || verses[0].chapter_number,
              verse: parsedRef.verse!,
              verse_text: combinedText,
              translation: verses[0].translation || translation,
            });
          } else {
            // Single verse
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
          }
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
