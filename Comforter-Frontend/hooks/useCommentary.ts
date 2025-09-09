import { useState } from "react";
import { aiService } from "@/services/aiService";
import {
  usePreferredTranslation,
  useSpiritualPreferences,
} from "./useUserPreferences";

interface UseCommentaryProps {
  // Remove apiEndpoint since we're using aiService
}

export const useCommentary = ({}: UseCommentaryProps = {}) => {
  const [showCommentaryModal, setShowCommentaryModal] = useState(false);
  const [commentary, setCommentary] = useState("");
  const [commentaryLoading, setCommentaryLoading] = useState(false);

  const preferredTranslation = usePreferredTranslation();
  const { spiritualPreferences } = useSpiritualPreferences();

  const fetchCommentary = async (
    verseContent: string,
    book?: string,
    chapter?: number,
    verseNumber?: number
  ) => {
    setShowCommentaryModal(true);
    setCommentaryLoading(true);
    setCommentary(""); // Clear previous
    try {
      // Construct verse reference and content. Prefer explicit reference
      // (book/chapter/verseNumber) when available. When multiple verses are
      // provided via a combined verseContent (e.g. "Genesis 7:15,16\n\n15. ..."),
      // split into a compact reference and a verse_content payload so the AI
      // backend can clearly see both the short ref and the full texts.
      let verseReference = "";
      let verse_content: string | undefined = undefined;

      if (book && chapter && verseNumber) {
        verseReference = `${book} ${chapter}:${verseNumber}`;
        if (verseContent && verseContent.trim().length > 0) {
          verse_content = verseContent.trim();
        }

        // Debug logging
        if (typeof __DEV__ !== "undefined" && __DEV__) {
          console.log("[useCommentary] Processing with explicit reference:", {
            book,
            chapter,
            verseNumber,
            verseReference,
            verseContentLength: verseContent?.length || 0,
            verse_content_set: !!verse_content,
          });
        }
      } else if (verseContent && verseContent.trim().length > 0) {
        const trimmed = verseContent.trim();

        // Detect a leading compact ref like "Genesis 7:15,16,17" on the first line
        const firstLine = trimmed.split(/\r?\n/)[0] || "";
        const refLike = /^[A-Za-z\s]+\s\d+:\d+(?:,\d+)*(?:-\d+)?$/;

        if (refLike.test(firstLine)) {
          verseReference = firstLine;
          // Use the rest as verse_content if present
          const rest = trimmed.split(/\r?\n/).slice(1).join("\n").trim();
          verse_content = rest.length > 0 ? rest : undefined;
        } else {
          // No explicit compact ref found; since we have verse content from search results,
          // we should use a default reference and include the content
          verseReference = "Selected Verse";
          verse_content = trimmed;
        }
      } else {
        verseReference =
          book && chapter ? `${book} ${chapter}` : "Scripture Verse";
      }

      // Include user preferences in the commentary request
      const userPreferences = {
        translation: preferredTranslation,
        denomination: spiritualPreferences.tradition || "non-denominational",
        communication_style:
          spiritualPreferences.communicationStyle || "conversational",
      };

      // Use aiService with the correct format the AI service expects
      // Build request, include verse_content when available so the backend
      // AI receives both a short reference and full verse texts for multi-verse
      // commentary requests.
      const requestPayload: any = {
        verse_reference: verseReference,
        commentary_type: "practical",
        user_preferences: userPreferences,
      };
      if (verse_content) {
        // When multiple verses are included, prepend a short instruction so the
        // AI returns separate commentary for each verse instead of focusing
        // only on the first one.
        const multiVerseDetected =
          (verseReference && verseReference.includes(",")) ||
          (verse_content.match(/^\s*\d+\./gm) || []).length > 1;

        if (multiVerseDetected) {
          requestPayload.verse_text =
            "Please provide a short, separate commentary for each numbered verse below, and label each section with the verse number (for example: 'Verse 3:').\n\n" +
            verse_content;
        } else {
          requestPayload.verse_text = verse_content;
        }
      }

      let result: any;
      try {
        // Debug logging
        if (typeof __DEV__ !== "undefined" && __DEV__) {
          console.log("[useCommentary] Request payload:", {
            verse_reference: requestPayload.verse_reference,
            verse_text: requestPayload.verse_text ? "PROVIDED" : "NOT_PROVIDED",
            commentary_type: requestPayload.commentary_type,
            user_preferences: requestPayload.user_preferences,
          });
        }

        result = await aiService.generateCommentary(requestPayload);
      } catch (err: any) {
        // Surface rate-limit friendly message when available
        if (err?.isRateLimit) {
          const info = err.rateLimitInfo;
          const humanMsg =
            info?.message ||
            (info?.seconds_until_reset
              ? `Try again in ${info.seconds_until_reset} seconds.`
              : "Rate limit exceeded. Please try later.");
          setCommentary(humanMsg);
          setCommentaryLoading(false);
          // Keep the modal open but show the friendly message
          return;
        }
        throw err;
      }

      // Normalize the result to a string so the modal can safely render it.
      const normalizeResultToString = (res: any): string => {
        if (!res) return "No commentary available.";
        if (typeof res === "string") return res;
        if (typeof res === "object") {
          // First check for the commentary content only - ignore ai_meta
          if (typeof res.commentary === "string") {
            return res.commentary.trim();
          }
          if (typeof res.commentary_text === "string") {
            return res.commentary_text.trim();
          }
          if (typeof res.response === "string") {
            return res.response.trim();
          }
          if (typeof res.content === "string") {
            return res.content.trim();
          }

          // If none of the expected fields exist, return a fallback message
          return "Commentary content not available in expected format.";
        }
        return String(res);
      };

      setCommentary(normalizeResultToString(result));
    } catch (err) {
      console.error("Commentary error:", err);
      setCommentary("Let's try another path... (Unable to load commentary)");
    }
    setCommentaryLoading(false);
  };

  const closeCommentaryModal = () => {
    setShowCommentaryModal(false);
  };

  return {
    showCommentaryModal,
    commentary,
    commentaryLoading,
    fetchCommentary,
    closeCommentaryModal,
  };
};
