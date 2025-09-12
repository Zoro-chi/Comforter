import mongoose from "mongoose";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const mongoUri: string =
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  process.env.MONGO_URL ||
  "";

if (!mongoUri) {
  console.error(
    "No Mongo connection string found. Set MONGO_URI / MONGODB_URI / MONGO_URL in Railway Variables."
  );
  process.exit(1);
}

// mask credentials in logs
const safeLogUri = mongoUri.replace(/\/\/(.+?):(.+?)@/, "//<user>:<redacted>@");
console.log(`[mongo] resolved URI: ${safeLogUri}`);

// Optional: Set mongoose configuration options if needed (e.g., strictQuery)
// mongoose.set('strictQuery', false);

const connectToMongoDB = async (): Promise<void> => {
  // Set up retry mechanism with exponential backoff
  let retryAttempts = 0;
  const maxRetryAttempts = 10;
  const initialDelay = 1000; // 1 second

  const connectWithRetry = async (): Promise<boolean> => {
    try {
      console.log(
        `Attempting MongoDB connection to ${mongoUri} (attempt ${
          retryAttempts + 1
        })`
      );

      // Mongoose 6+ no longer requires useNewUrlParser and useUnifiedTopology options
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10000, // Timeout after 10s instead of 30s default
        socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
        // Enable the retry mechanism built into the MongoDB driver
        retryWrites: true,
        retryReads: true,
      });

      console.log(
        `MongoDB successfully connected to ${mongoose.connection.host}`
      );
      retryAttempts = 0; // Reset retry counter on successful connection

      return true;
    } catch (error) {
      console.error(
        `MongoDB connection error (attempt ${retryAttempts + 1}):`,
        error
      );

      if (retryAttempts < maxRetryAttempts) {
        retryAttempts++;
        const delay = initialDelay * Math.pow(2, retryAttempts); // Exponential backoff
        console.log(`Retrying connection in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return connectWithRetry(); // Recursive retry
      } else {
        console.error(
          `Failed to connect to MongoDB after ${maxRetryAttempts} attempts.`
        );
        return false;
      }
    }
  };

  // Set up connection event handlers
  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected. Attempting to reconnect...");
    // Only trigger a reconnect if we're not already in a retry loop
    if (retryAttempts === 0) {
      setTimeout(() => connectWithRetry(), 2000);
    }
  });

  mongoose.connection.on("reconnected", () => {
    console.info("MongoDB reconnected successfully");
  });

  // Start the initial connection attempt
  await connectWithRetry();
};

export default connectToMongoDB;
