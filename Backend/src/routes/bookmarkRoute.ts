import express from "express";
import { validateRequest } from "../middleware/validateRequest";
import { CreateBookmarkSchema, UpdateBookmarkSchema } from "../dto/bookmark";
import * as bookmarkService from "../service/bookmarkService";
import { APIError, NotFoundError } from "../utils/error/errors";

const router = express.Router();

// Simple test route to verify router is working
router.get("/test", (req, res) => {
  res.json({ message: "Bookmark router is working!" });
});

// Get all bookmarks for a specific user - this will be at /api/bookmarks/users/:userId
router.get("/users/:userId", async (req, res, next) => {
  try {
    const userIdParam = req.params.userId;
    const bookmarks = await bookmarkService.getBookmarksByUserId(userIdParam);

    res.json({ response: bookmarks });
  } catch (error) {
    next(error);
  }
});

// Create a new bookmark
router.post("/", async (req, res, next) => {
  try {
    const bookmarkData = req.body;
    const newBookmark = await bookmarkService.createBookmark(bookmarkData);
    res.status(201).json({ response: newBookmark });
  } catch (error) {
    next(error);
  }
});

// Get a specific bookmark (must be after more specific routes)
router.get("/:id", async (req, res, next) => {
  try {
    const bookmarkId = parseInt(req.params.id, 10);
    const bookmark = await bookmarkService.getBookmarkById(bookmarkId);

    if (!bookmark) {
      throw new NotFoundError(`Bookmark with ID ${bookmarkId} not found`);
    }

    res.json({ response: bookmark });
  } catch (error) {
    next(error);
  }
});

// Create a new bookmark
router.post("/", async (req, res, next) => {
  try {
    const bookmarkData = req.body;
    const newBookmark = await bookmarkService.createBookmark(bookmarkData);
    res.status(201).json({ response: newBookmark });
  } catch (error) {
    next(error);
  }
});

// Update a bookmark
router.put(
  "/:id",
  validateRequest({ body: UpdateBookmarkSchema }),
  async (req, res, next) => {
    try {
      const bookmarkId = parseInt(req.params.id, 10);
      const bookmarkData = req.body;
      const updatedBookmark = await bookmarkService.updateBookmark(
        bookmarkId,
        bookmarkData
      );

      if (!updatedBookmark) {
        throw new NotFoundError(`Bookmark with ID ${bookmarkId} not found`);
      }

      res.json({ response: updatedBookmark });
    } catch (error) {
      next(error);
    }
  }
);

// Delete a bookmark
router.delete("/:id", async (req, res, next) => {
  try {
    const bookmarkId = parseInt(req.params.id, 10);
    const success = await bookmarkService.deleteBookmark(bookmarkId);

    if (!success) {
      throw new NotFoundError(`Bookmark with ID ${bookmarkId} not found`);
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
