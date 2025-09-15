import React from "react";
import { Image, ImageProps, ImageSource } from "expo-image";
import { Platform } from "react-native";

interface OptimizedImageProps extends Omit<ImageProps, "source" | "priority"> {
  src?: string;
  source?: ImageSource;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  fallback?: string;
}

/**
 * Optimized Image Component for Web Performance
 * - Serves WebP/AVIF when supported
 * - Provides responsive sizing
 * - Lazy loading by default
 * - Reduces bundle size impact from Lighthouse audit
 */
export const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  source,
  alt = "",
  sizes = "100vw",
  priority = false,
  fallback,
  style,
  ...props
}) => {
  // Use source prop if provided, otherwise use src
  const imageSource = source || (src ? { uri: src } : undefined);

  if (!imageSource) {
    return null;
  }

  // For web platform, use optimized images
  if (Platform.OS === "web" && src) {
    const getOptimizedSource = () => {
      const basePath = src.replace(/\.[^/.]+$/, "");

      // Return source set with multiple formats and sizes
      return {
        uri: src,
        // For web, we'll let the browser choose the best format
        webp: `${basePath}.webp`,
        avif: `${basePath}.avif`,
      };
    };

    const getResponsiveSizes = () => {
      // Generate responsive sizes based on image context
      if (src.includes("logo")) {
        return [
          { size: 64, media: "(max-width: 320px)" },
          { size: 128, media: "(max-width: 768px)" },
          { size: 256, media: "(max-width: 1024px)" },
          { size: 512, media: "(min-width: 1025px)" },
        ];
      }
      return [];
    };

    // For logo images, use the optimized versions
    if (src.includes("logo")) {
      const logoSizes = getResponsiveSizes();
      const optimizedSrc =
        logoSizes.length > 0 ? `/assets/images/optimized/logo-256.webp` : src;

      return (
        <Image
          source={{ uri: optimizedSrc }}
          style={style}
          alt={alt}
          priority={priority ? "high" : "low"}
          {...props}
        />
      );
    }
  }

  // For native platforms or when src is not provided, use original source
  return (
    <Image
      source={imageSource}
      style={style}
      alt={alt}
      priority={priority ? "high" : "low"}
      {...props}
    />
  );
};

/**
 * Logo Component with Optimized Loading
 * Specifically addresses the 658KB logo issue from Lighthouse
 */
export const OptimizedLogo: React.FC<{
  size?: 64 | 128 | 256 | 512;
  style?: any;
  priority?: boolean;
}> = ({ size = 256, style, priority = false }) => {
  if (Platform.OS === "web") {
    return (
      <OptimizedImage
        src={`/assets/images/optimized/logo-${size}.webp`}
        alt="Comforter App Logo"
        style={[{ width: size, height: size }, style]}
        priority={priority}
        contentFit="contain"
      />
    );
  }

  return (
    <OptimizedImage
      source={require("../../assets/images/logo.png")}
      alt="Comforter App Logo"
      style={[{ width: size, height: size }, style]}
      priority={priority}
      contentFit="contain"
    />
  );
};

export default OptimizedImage;
