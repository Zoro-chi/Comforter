import { useState } from "react";

interface UseCommentaryProps {
  apiEndpoint?: string;
}

export const useCommentary = ({
  apiEndpoint = "/api/commentary",
}: UseCommentaryProps = {}) => {
  const [showCommentaryModal, setShowCommentaryModal] = useState(false);
  const [commentary, setCommentary] = useState("");
  const [commentaryLoading, setCommentaryLoading] = useState(false);

  const fetchCommentary = async (verseContent: string) => {
    setShowCommentaryModal(true);
    setCommentaryLoading(true);
    setCommentary(""); // Clear previous
    try {
      // API call
      const response = await fetch(apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verse: verseContent }),
      });
      const data = await response.json();
      setCommentary(data.commentary || "No commentary available.");
    } catch (err) {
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
