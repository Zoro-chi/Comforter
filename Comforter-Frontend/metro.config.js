const { getDefaultConfig } = require("@expo/metro-config");

const defaultConfig = getDefaultConfig(__dirname);

// Enable source maps for better debugging
defaultConfig.resolver.sourceExts.push("cjs");
defaultConfig.resolver.unstable_enablePackageExports = false;

// Web-specific optimizations for Lighthouse audit improvements
if (process.env.EXPO_OS === "web") {
  // Enable tree shaking for better bundle size
  defaultConfig.transformer.minifierConfig = {
    keep_fnames: true,
    mangle: {
      keep_fnames: true,
    },
  };

  // Configure asset handling for optimized images
  defaultConfig.transformer.assetRegistryPath =
    "expo-asset/tools/hashAssetFiles";

  // Optimize asset handling
  defaultConfig.resolver.assetExts.push("webp", "avif");

  // Add public folder assets (including manifest.json)
  defaultConfig.resolver.assetExts.push("json");
}

// Performance monitoring
defaultConfig.transformer.experimentalImportSupport = true;
defaultConfig.transformer.unstable_allowRequireContext = true;

module.exports = defaultConfig;
