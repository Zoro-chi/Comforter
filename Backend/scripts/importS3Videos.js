#!/usr/bin/env node
/**
 * S3 Video Import Script
 *
 * This script imports video metadata from your S3 bucket into the database.
 * Run this once initially and then periodically to sync new uploads.
 *
 * Usage:
 *   node scripts/importS3Videos.js [prefix]
 *
 * Example:
 *   node scripts/importS3Videos.js videos/
 *   node scripts/importS3Videos.js devotional-backgrounds/
 */

require("dotenv").config();
const path = require("path");

// Add the src directory to the module path
require("ts-node").register({
  project: path.join(__dirname, "../tsconfig.json"),
});

const { s3VideoService } = require("../src/service/s3VideoService");

async function main() {
  const prefix = process.argv[2] || "videos/";

  console.log("🎬 Starting S3 Video Import Script");
  console.log("📁 Bucket:", process.env.S3_BUCKET_NAME);
  console.log("📂 Prefix:", prefix);
  console.log("🌍 Region:", process.env.AWS_REGION || "us-east-1");
  console.log("");

  if (!process.env.S3_BUCKET_NAME) {
    console.error("❌ Error: S3_BUCKET_NAME environment variable is required");
    process.exit(1);
  }

  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.error(
      "❌ Error: AWS credentials are required (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)"
    );
    process.exit(1);
  }

  try {
    console.log("🔄 Starting import...");
    await s3VideoService.importVideosFromS3(prefix);

    console.log("");
    console.log("📊 Getting usage statistics...");
    const stats = await s3VideoService.getUsageStats();
    console.log(`📈 Total videos: ${stats.totalVideos}`);
    console.log(`✅ Active videos: ${stats.activeVideos}`);
    console.log(`🆕 Never used: ${stats.neverUsed}`);
    console.log(`📅 Recently used (30 days): ${stats.recentlyUsed}`);

    console.log("");
    console.log("🎉 Import completed successfully!");
  } catch (error) {
    console.error("❌ Import failed:", error);
    process.exit(1);
  }

  process.exit(0);
}

// Handle uncaught exceptions
process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error);
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1);
});

main();
