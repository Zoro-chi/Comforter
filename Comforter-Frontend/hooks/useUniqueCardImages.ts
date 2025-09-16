import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { imageService, CardBackgroundImage } from "../services/imageService";

export interface UniqueCardImage extends CardBackgroundImage {
  id: string;
  // store s3Key so we can refresh presigned URLs when reading the cache
  s3Key?: string;
}

// Shape stored in cache (no presignedUrl)
interface CachedImage {
  s3Key: string;
  metadata?: {
    filename?: string;
    width?: number | null;
    height?: number | null;
  };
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

// Helper function to get cached raw images (no presignedUrl)
const getCachedImages = async (
  count: number
): Promise<CachedImage[] | null> => {
  try {
    const cacheKey = getCacheKey(count);
    const cachedData = await AsyncStorage.getItem(cacheKey);

    if (cachedData) {
      const { images, cacheTime } = JSON.parse(cachedData);

      if (isCacheValid(cacheTime)) {
        return images as CachedImage[];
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
  images: CachedImage[]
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
          console.log(
            `✅ Found cached images (${count} images), refreshing presigned URLs`
          );

          // Attempt to refresh presigned URLs for all cached items
          try {
            const refreshed = await Promise.all(
              cachedImages.map(async (c) => {
                try {
                  const newUrl = await imageService.getPresignedUrl(c.s3Key);
                  if (!newUrl) return null;
                  const img: UniqueCardImage = {
                    s3Key: c.s3Key,
                    presignedUrl: newUrl,
                    metadata: c.metadata
                      ? {
                          filename: c.metadata.filename,
                          width: c.metadata.width ?? undefined,
                          height: c.metadata.height ?? undefined,
                        }
                      : undefined,
                    id: c.id,
                  };
                  return img;
                } catch (e) {
                  return null;
                }
              })
            );

            const allRefreshed = refreshed.every((r) => r !== null);
            if (allRefreshed) {
              console.log(
                "🔁 Successfully refreshed all presigned URLs from cache"
              );
              setImages(refreshed as UniqueCardImage[]);
              setLoading(false);
              return;
            }
            console.warn(
              "Some cached presigned URLs failed to refresh; fetching fresh images"
            );
          } catch (e) {
            console.warn(
              "Failed to refresh presigned URLs from cache, fetching fresh images",
              e
            );
          }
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
              s3Key: selectedImage.s3Key,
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
          // Store only s3Key + metadata + id in cache (do not store presignedUrl)
          const toCache = validImages.map((v) => ({
            s3Key: v.s3Key as string,
            metadata: v.metadata,
            id: v.id,
          }));
          await setCachedImages(count, toCache);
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
            // try to preserve s3Key if available from the selection
            const possibleS3Key = (uniqueImage as any).s3Key || undefined;
            fetchedImages.push({
              ...uniqueImage,
              s3Key: possibleS3Key,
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
          const toCache = validImages
            .filter((v) => v.s3Key)
            .map((v) => ({
              s3Key: v.s3Key as string,
              metadata: v.metadata,
              id: v.id,
            }));
          if (toCache.length > 0) await setCachedImages(count, toCache);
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
