module.exports = function (api) {
  api.cache(true);

  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // Handle TypeScript paths in imports
      [
        "module-resolver",
        {
          root: ["./"],
          extensions: [".ios.js", ".android.js", ".js", ".ts", ".tsx", ".json"],
          alias: {
            "@": "./",
          },
        },
      ],
      // Add Reanimated plugin if you're using it
      "react-native-reanimated/plugin",
    ],
  };
};
