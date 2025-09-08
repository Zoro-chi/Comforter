import express from "express";
import noteRouter from "./routes/noteRoute";
import highlightRouter from "./routes/highlightRoute";
import bookmarkRouter from "./routes/bookmarkRoute";
import conversationRouter from "./routes/conversationRoute";
import authRouter from "./routes/authRoute";
import testRouter from "./routes/test";
import userRouter from "./routes/userRoute";
import userStatsRouter from "./routes/userStatsRoute";
import publicDevotionalRouter from "./routes/publicDevotional";
import videosRouter from "./routes/videos";
import imagesRouter from "./routes/images";

const app = express();

// Middleware
app.use(express.json());

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Register routes
app.use("/api/auth", authRouter);
app.use("/api/test", testRouter);
app.use("/api/notes", noteRouter);
app.use("/api/highlights", highlightRouter);
app.use("/api/users", userRouter);
app.use("/api/users", userStatsRouter); // Mount stats routes under /api/users
app.use("/api/users/:userId/notes", noteRouter);
app.use("/api/users/:userId/highlights", highlightRouter);
app.use("/api/bookmarks", bookmarkRouter);
app.use("/api/users/:userId/bookmarks", bookmarkRouter);
app.use("/api/conversations", conversationRouter);
app.use("/api/devotionals/public", publicDevotionalRouter);
app.use("/api/videos", videosRouter);
app.use("/api/images", imagesRouter);

export default app;
