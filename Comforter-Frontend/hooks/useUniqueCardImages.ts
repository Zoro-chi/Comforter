import { useState, useEffect } from "react";
import { imageService, CardBackgroundImage } from "../services/imageService";

export interface UniqueCardImage extends CardBackgroundImage {
  id: string;
}

export function useUniqueCardImages(count: number = 4): {
  images: (UniqueCardImage | null)[];
  loading: boolean;
  error: boolean;
  refetch: () => Promise<void>;
} {
  const [images, setImages] = useState<(UniqueCardImage | null)[]>(
    Array(count).fill(null)
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchUniqueImages = async () => {
    try {
      setLoading(true);
      setError(false);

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

        setImages(fetchedImages);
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

        setImages(fetchedImages);
      }
    } catch (error) {
      console.error("Error fetching unique card images:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const refetch = async () => {
    await fetchUniqueImages();
  };

  useEffect(() => {
    fetchUniqueImages();
  }, [count]);

  return {
    images,
    loading,
    error,
    refetch,
  };
}
