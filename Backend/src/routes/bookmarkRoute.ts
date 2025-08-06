import express from "express";
import { validateRequest } from "../middleware/validateRequest";
import { CreateBookmarkSchema, UpdateBookmarkSchema } from "../dto/bookmark";
import * as bookmarkService from "../service/bookmarkService";
import { APIError, NotFoundError } from "../utils/error/errors";

const router = express.Router();

// Get all bookmarks for a user
router.get("/users/:userId/bookmarks", async (req, res, next) => {
  try {
    const userIdParam = req.params.userId;
    let bookmarks;

    if (userIdParam === "anonymous") {
      // Handle anonymous bookmarks (e.g., use a special DB row, or return an empty array)
      // bookmarks = await bookmarkService.getBookmarksByUserId("anonymous");
      bookmarks = [] as any;
    } else {
      const userId = parseInt(userIdParam, 10);
      bookmarks = await bookmarkService.getBookmarksByUserId(userId);
    }

    res.json({ response: bookmarks });
  } catch (error) {
    next(error);
  }
});

// Get a specific bookmark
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
router.post(
  "/",
  validateRequest({ body: CreateBookmarkSchema }),
  async (req, res, next) => {
    try {
      const bookmarkData = req.body;
      const newBookmark = await bookmarkService.createBookmark(bookmarkData);
      res.status(201).json({ response: newBookmark });
    } catch (error) {
      next(error);
    }
  }
);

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
