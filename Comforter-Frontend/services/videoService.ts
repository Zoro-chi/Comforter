const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

export interface VideoPresignResponse {
  success: boolean;
  data?: {
    presignedUrl: string;
    expiresIn: number;
  };
  message?: string;
}

class VideoService {
  /**
   * Get a presigned URL for a video stored in S3
   */
  async getPresignedUrl(s3Key: string): Promise<string | null> {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/videos/presign/${encodeURIComponent(s3Key)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        console.error("Failed to fetch presigned URL:", response.status);
        return null;
      }

      const result: VideoPresignResponse = await response.json();

      if (result.success && result.data) {
        return result.data.presignedUrl;
      } else {
        console.error("Failed to get presigned URL:", result.message);
        return null;
      }
    } catch (error) {
      console.error("Error fetching presigned URL:", error);
      return null;
    }
  }
}

export const videoService = new VideoService();
export default videoService;
