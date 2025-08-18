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
      // Construct verse reference - if we have book/chapter/verse, use that format
      let verseReference = "";
      if (book && chapter && verseNumber) {
        verseReference = `${book} ${chapter}:${verseNumber}`;
      } else {
        // Fallback - prefer the verse content so AI gets the actual text
        // If verseContent is empty, fall back to a generic label.
        verseReference =
          verseContent && verseContent.trim().length > 0
            ? verseContent.trim()
            : book && chapter
            ? `${book} ${chapter}`
            : "Scripture Verse";
      }

      // Include user preferences in the commentary request
      const userPreferences = {
        translation: preferredTranslation,
        denomination: spiritualPreferences.tradition || "non-denominational",
        communication_style:
          spiritualPreferences.communicationStyle || "conversational",
      };

      // Use aiService with the correct format the AI service expects
      const result = await aiService.generateCommentary({
        verse_reference: verseReference,
        commentary_type: "practical", // Default to practical commentary
        user_preferences: userPreferences,
      });

      // Normalize the result to a string so the modal can safely render it.
      const normalizeResultToString = (res: any): string => {
        if (!res) return "No commentary available.";
        if (typeof res === "string") return res;
        if (typeof res === "object") {
          // Prefer explicit commentary_text field returned by AI service
          if (typeof res.commentary_text === "string")
            return res.commentary_text;
          if (typeof res.response === "string") return res.response;

          // Otherwise build a simple readable summary from object keys
          try {
            return Object.entries(res)
              .map(([k, v]) => {
                const value =
                  v == null
                    ? ""
                    : typeof v === "string"
                    ? v
                    : JSON.stringify(v, null, 2);
                return `${k.replace(/_/g, " ")}: ${value}`;
              })
              .join("\n\n");
          } catch (e) {
            return String(res);
          }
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
