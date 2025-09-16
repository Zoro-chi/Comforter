import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { imageService, CardBackgroundImage } from "../services/imageService";

export interface UniqueCardImage extends CardBackgroundImage {
  id: string;
}

// Cache configuration
const CACHE_KEY_PREFIX = "home_card_images_";
const CACHE_EXPIRY_HOURS = 24;

// Helper function to check if cache is valid
const isCacheValid = (cacheTime: number): boolean => {
  const now = new Date().getTime();
  const hoursElapsed = (now - cacheTime) / (1000 * 60 * 60);
  return hoursElapsed < CACHE_EXPIRY_HOURS;
};

// Helper function to get cache key
const getCacheKey = (count: number): string => {
  return `${CACHE_KEY_PREFIX}${count}`;
};

// Helper function to get cached images
const getCachedImages = async (
  count: number
): Promise<UniqueCardImage[] | null> => {
  try {
    const cacheKey = getCacheKey(count);
    const cachedData = await AsyncStorage.getItem(cacheKey);

    if (cachedData) {
      const { images, cacheTime } = JSON.parse(cachedData);

      if (isCacheValid(cacheTime)) {
        return images;
      } else {
        // Cache expired, remove it
        await AsyncStorage.removeItem(cacheKey);
      }
    }
  } catch (error) {
    console.error("Error reading image cache:", error);
  }

  return null;
};

// Helper function to cache images
const setCachedImages = async (
  count: number,
  images: UniqueCardImage[]
): Promise<void> => {
  try {
    const cacheKey = getCacheKey(count);
    const cacheData = {
      images,
      cacheTime: new Date().getTime(),
    };

    await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheData));
  } catch (error) {
    console.error("Error caching images:", error);
  }
};

export function useUniqueCardImages(count: number = 4): {
  images: (UniqueCardImage | null)[];
  loading: boolean;
  error: boolean;
  refetch: (forceRefresh?: boolean) => Promise<void>;
  clearCache: () => Promise<void>;
} {
  const [images, setImages] = useState<(UniqueCardImage | null)[]>(
    Array(count).fill(null)
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchUniqueImages = async (forceRefresh: boolean = false) => {
    try {
      setLoading(true);
      setError(false);

      // Try to get from cache first (unless forcing refresh)
      if (!forceRefresh) {
        const cachedImages = await getCachedImages(count);
        if (cachedImages && cachedImages.length === count) {
          console.log(`✅ Using cached images (${count} images)`);
          setImages(cachedImages);
          setLoading(false);
          return;
        }
      }

      console.log(`🔄 Fetching fresh images (${count} images)`);

      // Use the batch endpoint for better performance and guaranteed uniqueness
      const selectedImages = await imageService.selectMultipleUniqueImages(
        count
      );

      if (selectedImages.length > 0) {
        // Convert to CardBackgroundImage format with presigned URLs
        const fetchedImages: (UniqueCardImage | null)[] = [];

        for (let i = 0; i < selectedImages.length; i++) {
          const selectedImage = selectedImages[i];
          if (!selectedImage) continue;

          const presignedUrl = await imageService.getPresignedUrl(
            selectedImage.s3Key
          );

          if (presignedUrl) {
            fetchedImages.push({
              presignedUrl,
              metadata: {
                filename: selectedImage.filename,
                width: selectedImage.width,
                height: selectedImage.height,
              },
              id: `card-${i}-${Date.now()}`,
            });
          } else {
            fetchedImages.push(null);
          }
        }

        // Filter out null values for caching
        const validImages = fetchedImages.filter(
          (img): img is UniqueCardImage => img !== null
        );

        setImages(fetchedImages);

        // Cache the valid images for 24 hours
        if (validImages.length > 0) {
          await setCachedImages(count, validImages);
        }
      } else {
        // Fallback to old method if batch fails
        const fetchedImages: (UniqueCardImage | null)[] = [];
        const usedS3Keys = new Set<string>();

        for (let i = 0; i < count; i++) {
          let attempts = 0;
          let uniqueImage: CardBackgroundImage | null = null;

          while (attempts < 10) {
            const image = await imageService.getCardBackgroundImage();

            if (image && !usedS3Keys.has(image.presignedUrl)) {
              uniqueImage = image;
              usedS3Keys.add(image.presignedUrl);
              break;
            }

            attempts++;
            await new Promise((resolve) => setTimeout(resolve, 100));
          }

          if (uniqueImage) {
            fetchedImages.push({
              ...uniqueImage,
              id: `card-${i}-${Date.now()}`,
            });
          } else {
            fetchedImages.push(null);
          }
        }

        // Filter out null values for caching
        const validImages = fetchedImages.filter(
          (img): img is UniqueCardImage => img !== null
        );

        setImages(fetchedImages);

        // Cache the valid images for 24 hours (fallback method)
        if (validImages.length > 0) {
          await setCachedImages(count, validImages);
        }
      }
    } catch (error) {
      console.error("Error fetching unique card images:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const refetch = async (forceRefresh: boolean = false) => {
    await fetchUniqueImages(forceRefresh);
  };

  const clearCache = async () => {
    try {
      const cacheKey = getCacheKey(count);
      await AsyncStorage.removeItem(cacheKey);
    } catch (error) {
      console.error("Error clearing image cache:", error);
    }
  };

  useEffect(() => {
    fetchUniqueImages();
  }, [count]);

  return {
    images,
    loading,
    error,
    refetch,
    clearCache,
  };
}
