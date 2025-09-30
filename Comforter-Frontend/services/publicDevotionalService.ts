const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

export interface TodaysDevotional {
  id: string;
  title: string;
  devotionalText: string;
  anchorVerse: string;
  dailyTheme: string;
  date: string;
  specialDay?: string;
  estimatedReadingTime?: number;
  videoS3Key?: string;
  videoUrl?: string;
  openingPrayer?: string;
  closingPrayer?: string;
  reflectionQuestions?: string[];
  actionStep?: string;
  prayerPoints?: string[];
  nextSuggestedReading?: string[];
  video?: {
    videoId: string;
    title: string;
    url: string;
    thumbnail?: string;
    channelTitle?: string;
  };
}

export interface PublicDevotionalResponse {
  success: boolean;
  data?: TodaysDevotional;
  message?: string;
}

export const publicDevotionalService = {
  async getTodaysDevotional(): Promise<TodaysDevotional | null> {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/devotionals/public/today?length=long`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (response.ok) {
        const data: PublicDevotionalResponse = await response.json();
        return data.success && data.data ? data.data : null;
      } else if (response.status === 404) {
        console.log("No public devotional available for today");
        return null;
      } else {
        console.error("Failed to fetch today's devotional:", response.status);
        return null;
      }
    } catch (error) {
      console.error("Error fetching today's devotional:", error);
      return null;
    }
  },

  async getDevotionalByDate(date: string): Promise<TodaysDevotional | null> {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/devotionals/public/${date}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (response.ok) {
        const data: PublicDevotionalResponse = await response.json();
        return data.success && data.data ? data.data : null;
      } else if (response.status === 404) {
        console.log(`No public devotional available for ${date}`);
        return null;
      } else {
        console.error("Failed to fetch devotional by date:", response.status);
        return null;
      }
    } catch (error) {
      console.error("Error fetching devotional by date:", error);
      return null;
    }
  },

  async getRecentDevotionals(limit: number = 10): Promise<TodaysDevotional[]> {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/devotionals/public/recent/${limit}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        return data.success && data.data ? data.data : [];
      } else {
        console.error("Failed to fetch recent devotionals:", response.status);
        return [];
      }
    } catch (error) {
      console.error("Error fetching recent devotionals:", error);
      return [];
    }
  },

  async generateDevotionalWithLength(
    length: "short" | "medium" | "long" | "extended",
    theme?: string
  ): Promise<TodaysDevotional | null> {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/devotionals/public/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            length: length,
            theme: theme,
          }),
        }
      );

      if (response.ok) {
        const data: PublicDevotionalResponse = await response.json();
        return data.success && data.data ? data.data : null;
      } else {
        console.error("Failed to generate devotional:", response.status);
        return null;
      }
    } catch (error) {
      console.error("Error generating devotional:", error);
      return null;
    }
  },
};
