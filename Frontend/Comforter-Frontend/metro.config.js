// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Add additional file extensions
config.resolver.sourceExts = [...config.resolver.sourceExts, "mjs", "cjs"];

// Make sure Metro can resolve imports from the root directory
config.watchFolders = [path.resolve(__dirname)];

// Ensure Node.js packages work correctly
config.resolver.extraNodeModules = {
  "@": path.resolve(__dirname),
};

module.exports = config;
