/**
 * YouTube Search Utility for Personalized Devotionals
 *
 * This utility helps search for relevant YouTube videos from a specific channel
 * based on the Bible verse or theme for personalized devotionals.
 */

interface YouTubeVideo {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  publishedAt: string;
  channelTitle: string;
  url: string;
}

interface YouTubeSearchResponse {
  success: boolean;
  videos: YouTubeVideo[];
  error?: string;
}

/**
 * Search YouTube videos from a specific channel based on Bible verse or topic
 */
export async function searchYouTubeVideosForVerse(
  verse: string,
  topic?: string,
  maxResults: number = 5
): Promise<YouTubeSearchResponse> {
  try {
    // This would be called from the AI service with the API key
    // For now, this is a placeholder for the frontend integration

    // Extract key terms from the verse for search
    const searchTerms = extractSearchTerms(verse, topic);

    // The actual API call would be made from the AI service
    // This is just the structure for the frontend
    console.log("YouTube search terms:", searchTerms);

    return {
      success: true,
      videos: [], // Will be populated by the AI service
    };
  } catch (error) {
    console.error("YouTube search error:", error);
    return {
      success: false,
      videos: [],
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Extract relevant search terms from Bible verse and topic
 */
function extractSearchTerms(verse: string, topic?: string): string[] {
  const terms: string[] = [];

  // Extract book name from verse reference (e.g., "John 3:16" -> "John")
  const bookMatch = verse.match(/^(\d?\s*\w+)/);
  if (bookMatch) {
    terms.push(bookMatch[1].trim());
  }

  // Add topic if provided
  if (topic) {
    terms.push(topic);
  }

  // Common devotional terms to help with search
  const devotionalTerms = [
    "devotional",
    "Bible study",
    "Scripture",
    "Christian",
    "faith",
    "sermon",
  ];

  // Select a few relevant terms to avoid making the search too specific
  terms.push(...devotionalTerms.slice(0, 2));

  return terms.filter((term) => term.length > 2); // Filter out very short terms
}

/**
 * Format YouTube video URL for embedding
 */
export function formatYouTubeEmbedUrl(
  videoId: string,
  autoplay: boolean = false
): string {
  const params = new URLSearchParams({
    autoplay: autoplay ? "1" : "0",
    mute: "1",
    controls: "1",
    showinfo: "0",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });

  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

/**
 * Extract video ID from YouTube URL
 */
export function extractVideoId(url: string): string | null {
  const regex =
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

export type { YouTubeSearchResponse, YouTubeVideo };
