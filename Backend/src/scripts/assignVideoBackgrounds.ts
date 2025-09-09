#!/usr/bin/env ts-node
/**
 * Script to assign video backgrounds to existing devotionals that don't have them
 */
import { connectToSQLDB } from "../db/pg/connection";
import PublicDevotional from "../db/pg/models/publicDevotional";
import { s3VideoService } from "../service/s3VideoService";
import { Op } from "sequelize";

async function assignVideoBackgrounds() {
  console.log(
    "🎬 Starting video background assignment for existing devotionals..."
  );

  try {
    // Connect to database
    await connectToSQLDB();

    // Find all devotionals without video backgrounds
    const devotionalsWithoutVideos = await PublicDevotional.findAll({
      where: {
        [Op.or]: [
          { video_s3_key: { [Op.is]: null as any } },
          { video_s3_key: "" },
          { video_s3_key: { [Op.eq]: null as any } },
        ],
      },
      order: [["date", "DESC"]],
    });

    console.log(
      `📊 Found ${devotionalsWithoutVideos.length} devotionals without video backgrounds`
    );

    if (devotionalsWithoutVideos.length === 0) {
      console.log("✅ All devotionals already have video backgrounds!");
      return;
    }

    let assigned = 0;
    let errors = 0;

    for (const devotional of devotionalsWithoutVideos) {
      try {
        // Select and reserve a video
        const selectedVideo = await s3VideoService.pickAndReserveVideo();

        if (selectedVideo) {
          // Update the devotional with the video S3 key
          await devotional.update({
            video_s3_key: selectedVideo.s3_key,
          });

          console.log(
            `✅ Assigned video ${selectedVideo.s3_key} (ID: ${selectedVideo.id}) to devotional "${devotional.title}" (${devotional.date})`
          );
          assigned++;
        } else {
          console.log(
            `⚠️ No videos available for devotional "${devotional.title}" (${devotional.date})`
          );
        }
      } catch (error) {
        console.error(
          `❌ Error assigning video to devotional "${devotional.title}" (${devotional.date}):`,
          error
        );
        errors++;
      }
    }

    console.log("\n📈 Assignment Summary:");
    console.log(`✅ Successfully assigned: ${assigned}`);
    console.log(`❌ Errors: ${errors}`);
    console.log(`📋 Total processed: ${devotionalsWithoutVideos.length}`);
  } catch (error) {
    console.error("❌ Script failed:", error);
    process.exit(1);
  }

  console.log("🎉 Video background assignment completed!");
  process.exit(0);
}

// Run the script
assignVideoBackgrounds();
