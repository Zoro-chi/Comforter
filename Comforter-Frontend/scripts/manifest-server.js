#!/usr/bin/env node

/**
 * Development Manifest Server
 * Serves manifest.json during development when Expo Web server doesn't serve it properly
 */

const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 8082;

// Serve manifest.json
app.get("/manifest.json", (req, res) => {
  const manifestPath = path.join(__dirname, "../public/manifest.json");

  if (fs.existsSync(manifestPath)) {
    res.setHeader("Content-Type", "application/json");
    res.sendFile(manifestPath);
  } else {
    // Generate manifest from app.json if the static file doesn't exist
    const appJsonPath = path.join(__dirname, "../app.json");
    if (fs.existsSync(appJsonPath)) {
      const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
      const webConfig = appJson.expo.web;

      const manifest = {
        name: webConfig.name || appJson.expo.name,
        short_name: webConfig.shortName || appJson.expo.slug,
        description: webConfig.description || "Comforter App",
        start_url: webConfig.startUrl || "/",
        display: webConfig.display || "standalone",
        background_color: webConfig.backgroundColor || "#ffffff",
        theme_color: webConfig.themeColor || "#4F46E5",
        orientation: webConfig.orientation || "portrait-primary",
        scope: webConfig.scope || "/",
        lang: webConfig.lang || "en",
        dir: webConfig.dir || "ltr",
        categories: webConfig.categories || ["lifestyle"],
        prefer_related_applications:
          webConfig.preferRelatedApplications || false,
        icons: [
          {
            src: "/assets/images/optimized/icon-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/assets/images/optimized/icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/assets/images/optimized/maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      };

      res.setHeader("Content-Type", "application/json");
      res.json(manifest);
    } else {
      res.status(404).json({ error: "Manifest not found" });
    }
  }
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "Manifest server running" });
});

app.listen(PORT, () => {
  console.log(`📱 Manifest server running on http://localhost:${PORT}`);
  console.log(
    `🔗 Manifest available at: http://localhost:${PORT}/manifest.json`
  );
});
