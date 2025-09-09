import cron from "node-cron";
import { s3VideoService } from "../service/s3VideoService";
import { s3ImageService } from "../service/s3ImageService";

class MediaImportScheduler {
  constructor() {
    this.initializeScheduledTasks();
  }

  private initializeScheduledTasks() {
    // Run daily at 2 AM UTC to import new videos and images
    cron.schedule(
      "0 2 * * *",
      async () => {
        console.log("🕐 Starting scheduled media import...");

        try {
          await this.importNewVideos();
          await this.importNewImages();
          console.log("✅ Scheduled media import completed successfully");
        } catch (error) {
          console.error("❌ Error during scheduled media import:", error);
        }
      },
      {
        timezone: "UTC",
      }
    );

    // Run import on startup (after 30 seconds delay to ensure DB is ready)
    setTimeout(async () => {
      console.log("🚀 Running startup media import...");
      try {
        await this.importNewVideos();
        await this.importNewImages();
        console.log("✅ Startup media import completed");
      } catch (error) {
        console.error("❌ Error during startup media import:", error);
      }
    }, 30000);

    console.log(
      "📅 Media import scheduler initialized - will run daily at 2 AM UTC"
    );
  }

  private async importNewVideos(): Promise<void> {
    try {
      console.log("🎬 Starting video import from S3...");
      await s3VideoService.importVideosFromS3("videos/");
      console.log("✅ Video import completed");
    } catch (error) {
      console.error("❌ Error importing videos:", error);
      throw error;
    }
  }

  private async importNewImages(): Promise<void> {
    try {
      console.log("🖼️ Starting image import from S3...");
      await s3ImageService.importImagesFromS3("images/");
      console.log("✅ Image import completed");
    } catch (error) {
      console.error("❌ Error importing images:", error);
      throw error;
    }
  }

  // Manual trigger method for testing
  public async runManualImport(): Promise<void> {
    console.log("🔧 Running manual media import...");
    await this.importNewVideos();
    await this.importNewImages();
    console.log("✅ Manual media import completed");
  }

  //   // Get import statistics
  //   public async getImportStats(): Promise<{
  //     videos: { total: number; active: number; recentlyUsed: number };
  //     images: { total: number; active: number; recentlyUsed: number };
  //   }> {
  //     const [videoStats, imageStats] = await Promise.all([
  //       s3VideoService.getVideoStats(),
  //       s3ImageService.getImageStats(),
  //     ]);

  //     return {
  //       videos: videoStats,
  //       images: imageStats,
  //     };
  //   }
}

// Export singleton instance
export const mediaImportScheduler = new MediaImportScheduler();
export default mediaImportScheduler;
