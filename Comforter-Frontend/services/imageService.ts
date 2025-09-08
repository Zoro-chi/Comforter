const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

export interface ImageSelectResponse {
  success: boolean;
  data?: {
    id: number;
    s3Key: string;
    filename?: string;
    width?: number;
    height?: number;
    metadata?: any;
  };
  message?: string;
}

export interface ImagePresignResponse {
  success: boolean;
  data?: {
    url: string;
    expiresIn: number;
    metadata?: {
      filename?: string;
      width?: number;
      height?: number;
    };
  };
  message?: string;
}

export interface CardBackgroundImage {
  presignedUrl: string;
  metadata?: {
    filename?: string;
    width?: number;
    height?: number;
  };
}

class ImageService {
  /**
   * Select multiple unique images for card backgrounds (batch)
   */
  async selectMultipleUniqueImages(
    count: number = 4
  ): Promise<ImageSelectResponse["data"][]> {
    try {
      const response = await fetch(`${BACKEND_URL}/api/images/select-batch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          count,
          monthsThreshold: 6, // Don't reuse images from last 6 months
        }),
      });

      if (!response.ok) {
        console.error(
          "Failed to select multiple unique images:",
          response.status
        );
        return [];
      }

      const result = await response.json();

      if (result.success && result.data) {
        return result.data;
      } else {
        console.error("Failed to select multiple images:", result.message);
        return [];
      }
    } catch (error) {
      console.error("Error selecting multiple unique images:", error);
      return [];
    }
  }

  /**
   * Select a random image for card backgrounds
   */
  async selectRandomImage(): Promise<ImageSelectResponse["data"] | null> {
    try {
      const response = await fetch(`${BACKEND_URL}/api/images/select`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          monthsThreshold: 6, // Don't reuse images from last 6 months
        }),
      });

      if (!response.ok) {
        console.error("Failed to select random image:", response.status);
        return null;
      }

      const result: ImageSelectResponse = await response.json();

      if (result.success && result.data) {
        return result.data;
      } else {
        console.error("Failed to select image:", result.message);
        return null;
      }
    } catch (error) {
      console.error("Error selecting random image:", error);
      return null;
    }
  }

  /**
   * Get a presigned URL for an image stored in S3
   */
  async getPresignedUrl(s3Key: string): Promise<string | null> {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/images/presign/${encodeURIComponent(s3Key)}`,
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

      const result: ImagePresignResponse = await response.json();

      if (result.success && result.data) {
        return result.data.url;
      } else {
        console.error("Failed to get presigned URL:", result.message);
        return null;
      }
    } catch (error) {
      console.error("Error fetching presigned URL:", error);
      return null;
    }
  }

  /**
   * Get a random card background image with presigned URL
   * This combines selection and presigning in one call
   */
  async getCardBackgroundImage(): Promise<CardBackgroundImage | null> {
    try {
      // First select a random image
      const selectedImage = await this.selectRandomImage();
      if (!selectedImage) {
        return null;
      }

      // Then get the presigned URL
      const presignedUrl = await this.getPresignedUrl(selectedImage.s3Key);
      if (!presignedUrl) {
        return null;
      }

      return {
        presignedUrl,
        metadata: {
          filename: selectedImage.filename,
          width: selectedImage.width,
          height: selectedImage.height,
        },
      };
    } catch (error) {
      console.error("Error getting card background image:", error);
      return null;
    }
  }
}

export const imageService = new ImageService();
export default imageService;
