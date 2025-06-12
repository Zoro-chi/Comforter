import express from "express";
import noteRouter from "./routes/noteRoute";
import highlightRouter from "./routes/highlightRoute";
import bookmarkRouter from "./routes/bookmarkRoute";
import conversationRouter from "./routes/conversationRoute";

const app = express();

// Middleware
app.use(express.json());

// Register routes
app.use("/api/notes", noteRouter);
app.use("/api/highlights", highlightRouter);
app.use("/api/users/:userId/notes", noteRouter);
app.use("/api/users/:userId/highlights", highlightRouter);
app.use("/api/bookmarks", bookmarkRouter);
app.use("/api/users/:userId/bookmarks", bookmarkRouter);
app.use("/api/conversations", conversationRouter);

export default app;
