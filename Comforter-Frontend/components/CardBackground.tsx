import React, { useEffect, useState } from "react";
import {
  View,
  Image,
  StyleSheet,
  Dimensions,
  ViewStyle,
  ImageStyle,
  ActivityIndicator,
} from "react-native";
import { imageService, CardBackgroundImage } from "../services/imageService";

interface CardBackgroundProps {
  children: React.ReactNode;
  style?: ViewStyle;
  imageStyle?: ImageStyle;
  overlay?: boolean;
  overlayOpacity?: number;
  overlayColor?: string;
  fallbackColor?: string;
  aspectRatio?: number;
  borderRadius?: number;
  loadingIndicator?: boolean;
  backgroundImage?: CardBackgroundImage | null; // Pre-fetched image
  disableAutoFetch?: boolean; // Disable automatic image fetching
  priority?: "high" | "normal" | "low"; // Priority for loading
  lazy?: boolean; // Enable lazy loading
  onImageError?: () => void;
}

export const CardBackground: React.FC<CardBackgroundProps> = ({
  children,
  style,
  imageStyle,
  overlay = true,
  overlayOpacity = 0.4,
  overlayColor = "#000000",
  fallbackColor = "#f0f0f0",
  aspectRatio,
  borderRadius = 18,
  loadingIndicator = false,
  backgroundImage: preFetchedImage,
  disableAutoFetch = false,
  priority = "normal",
  lazy = false,
  onImageError,
}) => {
  const [backgroundImage, setBackgroundImage] =
    useState<CardBackgroundImage | null>(preFetchedImage || null);
  const [imageLoading, setImageLoading] = useState(!preFetchedImage);
  const [imageError, setImageError] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(!lazy || priority === "high");

  useEffect(() => {
    if (preFetchedImage) {
      setBackgroundImage(preFetchedImage);
      setImageLoading(false);
      setImageError(false);
    } else if (!disableAutoFetch && shouldLoad) {
      // Delay loading for low priority images to improve LCP
      if (priority === "low") {
        const timeout = setTimeout(() => {
          loadBackgroundImage();
        }, 100);
        return () => clearTimeout(timeout);
      } else {
        loadBackgroundImage();
      }
    }
  }, [preFetchedImage, disableAutoFetch, shouldLoad, priority]);

  // For lazy loading, trigger loading when needed
  useEffect(() => {
    if (lazy && !shouldLoad) {
      const timeout = setTimeout(() => {
        setShouldLoad(true);
      }, 50); // Small delay for lazy images
      return () => clearTimeout(timeout);
    }
  }, [lazy, shouldLoad]);

  const loadBackgroundImage = async () => {
    try {
      setImageLoading(true);
      setImageError(false);

      const image = await imageService.getCardBackgroundImage();
      if (image) {
        setBackgroundImage(image);
      } else {
        setImageError(true);
      }
    } catch (error) {
      console.error("Error loading background image:", error);
      setImageError(true);
    } finally {
      setImageLoading(false);
    }
  };

  const containerStyle: ViewStyle = {
    position: "relative",
    overflow: "hidden",
    borderRadius,
    backgroundColor: fallbackColor,
    width: "100%",
    height: "100%",
    flex: 1,
    ...style,
  };

  if (aspectRatio) {
    containerStyle.aspectRatio = aspectRatio;
  }

  const finalImageStyle: ImageStyle = {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    ...imageStyle,
  };

  return (
    <View style={containerStyle}>
      {/* Background Image */}
      {backgroundImage && !imageError && shouldLoad && (
        <Image
          source={{ uri: backgroundImage.presignedUrl }}
          style={finalImageStyle}
          resizeMode="cover"
          onError={() => {
            setImageError(true);
            if (onImageError) onImageError();
          }}
          onLoadStart={() => setImageLoading(true)}
          onLoadEnd={() => setImageLoading(false)}
          fadeDuration={priority === "high" ? 0 : 200}
        />
      )}

      {/* Loading Indicator */}
      {imageLoading && loadingIndicator && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#666" />
        </View>
      )}

      {/* Overlay */}
      {overlay && backgroundImage && !imageError && (
        <View
          style={[
            styles.overlay,
            {
              backgroundColor: overlayColor,
              opacity: overlayOpacity,
            },
          ]}
        />
      )}

      {/* Content */}
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  content: {
    position: "relative",
    zIndex: 1,
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 0,
  },
});

export default CardBackground;
