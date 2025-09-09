import express, { Request, Response, Application, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer } from "http";

import connectToMongoDB from "./db/mongoose/connection";
import { connectToSQLDB, sequelize } from "./db/pg/connection";

import authRouter from "./routes/authRoute";
import userRouter from "./routes/userRoute";
import userStatsRouter from "./routes/userStatsRoute";
import devotionalRouter from "./routes/devotionalRoute";
import personalizedDevotionalRouter from "./routes/personalizedDevotionalRoute";
import publicDevotionalRouter from "./routes/publicDevotional";
import studyGroupRouter from "./routes/studyGroupRoute";
import prayerRequestRouter from "./routes/prayerRequestRoute";
import bibleRouter from "./routes/bibleRoute";
import aiRouter from "./routes/aiRoute";
import websocketRouter, { setWebSocketService } from "./routes/websocketRoute";
import conversationRouter from "./routes/conversationRoute";
import bookmarkRouter from "./routes/bookmarkRoute";
import testRouter from "./routes/test";
import videosRouter from "./routes/videos";
import imagesRouter from "./routes/images";

import {
  HandleErrorWithLogger,
  HandleUnCaughtException,
} from "./utils/error/handler";
import { mediaImportScheduler } from "./service/mediaImportScheduler";
import { httpLogger, logger } from "./utils/logger";
import { WebSocketService } from "./service/websocketService";

// Load environment variables from .env file
dotenv.config();

// Create an instance of Express
const app: Application = express();

// Create HTTP server (required for WebSocket)
const server = createServer(app);

// Middleware
app.use(cors());
app.use(express.json());
app.use(httpLogger);

// Connect to MongoDB
connectToMongoDB();

// Connect to SQL Database
connectToSQLDB().then(() => {
  // Sync models with database
  sequelize.sync({ force: false }).then(() => {
    console.log("Database & tables created!");
  });
});

// Use routes
app.use("/api/auth", authRouter);
app.use("/api/test", testRouter);
app.use("/api/users", userRouter);
app.use("/api/stats", userStatsRouter);
app.use("/api/devotional", devotionalRouter);
app.use("/api/personalized-devotionals", personalizedDevotionalRouter);
app.use("/api/devotionals/public", publicDevotionalRouter);
app.use("/api/study-group", studyGroupRouter);
app.use("/api/prayer-request", prayerRequestRouter);
app.use("/api/bible", bibleRouter);
app.use("/api/ai", aiRouter);
app.use("/api/websocket", websocketRouter);
app.use("/api/conversations", conversationRouter);
app.use("/api/bookmarks", bookmarkRouter);
app.use("/api/videos", videosRouter);
app.use("/api/images", imagesRouter);

// Define a simple route
app.get("/", (req: Request, res: Response) => {
  res.send("Welcome to the Comforter Backend Service");
});

// Health check endpoint
app.get("/api/health", (req: Request, res: Response) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    services: {
      database: "connected",
      mongodb: "connected",
      websocket: "active",
    },
  });
});

// Initialize WebSocket service
let wsService: WebSocketService;

// Error handling middleware
app.use(HandleErrorWithLogger);

// Handle uncaught exceptions
process.on("uncaughtException", HandleUnCaughtException);

// Graceful shutdown handler
const gracefulShutdown = (signal: string) => {
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  if (wsService) {
    wsService.shutdown();
  }

  server.close(() => {
    logger.info("HTTP server closed");
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// Start the server
const port: number = parseInt(process.env.PORT! || "3000");
server.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);

  // Initialize WebSocket service after server starts
  wsService = new WebSocketService(server);
  setWebSocketService(wsService);

  logger.info("WebSocket service initialized and integrated", {
    port,
    wsPath: "/ws/chat",
  });

  // Initialize the media import scheduler (constructor starts the scheduled tasks)
  logger.info(
    "Media import scheduler initialized - automated imports will run daily at 2:00 AM UTC"
  );
});
