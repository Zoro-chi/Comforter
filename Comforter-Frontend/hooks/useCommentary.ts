import { useState } from "react";
import { aiService } from "@/services/aiService";

interface UseCommentaryProps {
  // Remove apiEndpoint since we're using aiService
}

export const useCommentary = ({}: UseCommentaryProps = {}) => {
  const [showCommentaryModal, setShowCommentaryModal] = useState(false);
  const [commentary, setCommentary] = useState("");
  const [commentaryLoading, setCommentaryLoading] = useState(false);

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
        // Fallback - just use the verse content or a generic reference
        verseReference =
          book && chapter ? `${book} ${chapter}` : "Scripture Verse";
      }

      // Use aiService with the correct format the AI service expects
      const result = await aiService.generateCommentary({
        verse_reference: verseReference,
        commentary_type: "practical", // Default to practical commentary
      });
      setCommentary(result || "No commentary available.");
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
