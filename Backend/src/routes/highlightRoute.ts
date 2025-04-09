import express from "express";
import { validateRequest } from "../middleware/validateRequest";
import { CreateHighlightSchema, UpdateHighlightSchema } from "../dto/highlight";
import * as highlightService from "../service/highlightService";
import { APIError, NotFoundError } from "../utils/error/errors";

const router = express.Router();

// Get all highlights for a user
router.get("/users/:userId/highlights", async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    const highlights = await highlightService.getHighlightsByUserId(userId);
    res.json({ response: highlights });
  } catch (error) {
    next(error);
  }
});

// Get a specific highlight
router.get("/:id", async (req, res, next) => {
  try {
    const highlightId = parseInt(req.params.id, 10);
    const highlight = await highlightService.getHighlightById(highlightId);

    if (!highlight) {
      throw new NotFoundError(`Highlight with ID ${highlightId} not found`);
    }

    res.json({ response: highlight });
  } catch (error) {
    next(error);
  }
});

// Create a new highlight
router.post(
  "/",
  validateRequest({ body: CreateHighlightSchema }),
  async (req, res, next) => {
    try {
      const highlightData = req.body;
      const newHighlight = await highlightService.createHighlight(
        highlightData
      );
      res.status(201).json({ response: newHighlight });
    } catch (error) {
      next(error);
    }
  }
);

// Update a highlight
router.put(
  "/:id",
  validateRequest({ body: UpdateHighlightSchema }),
  async (req, res, next) => {
    try {
      const highlightId = parseInt(req.params.id, 10);
      const highlightData = req.body;
      const updatedHighlight = await highlightService.updateHighlight(
        highlightId,
        highlightData
      );

      if (!updatedHighlight) {
        throw new NotFoundError(`Highlight with ID ${highlightId} not found`);
      }

      res.json({ response: updatedHighlight });
    } catch (error) {
      next(error);
    }
  }
);

// Delete a highlight
router.delete("/:id", async (req, res, next) => {
  try {
    const highlightId = parseInt(req.params.id, 10);
    const success = await highlightService.deleteHighlight(highlightId);

    if (!success) {
      throw new NotFoundError(`Highlight with ID ${highlightId} not found`);
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
