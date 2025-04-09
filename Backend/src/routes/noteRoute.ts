import express from "express";
import { validateRequest } from "../middleware/validateRequest";
import { CreateNoteSchema, UpdateNoteSchema } from "../dto/note";
import * as noteService from "../service/noteService";
import { APIError, NotFoundError } from "../utils/error/errors";

const router = express.Router();

// Get all notes for a user
router.get("/users/:userId/notes", async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    const notes = await noteService.getNotesByUserId(userId);
    res.json({ response: notes });
  } catch (error) {
    next(error);
  }
});

// Get a specific note
router.get("/:id", async (req, res, next) => {
  try {
    const noteId = parseInt(req.params.id, 10);
    const note = await noteService.getNoteById(noteId);

    if (!note) {
      throw new NotFoundError(`Note with ID ${noteId} not found`);
    }

    res.json({ response: note });
  } catch (error) {
    next(error);
  }
});

// Create a new note
router.post(
  "/",
  validateRequest({ body: CreateNoteSchema }),
  async (req, res, next) => {
    try {
      const noteData = req.body;
      const newNote = await noteService.createNote(noteData);
      res.status(201).json({ response: newNote });
    } catch (error) {
      next(error);
    }
  }
);

// Update a note
router.put(
  "/:id",
  validateRequest({ body: UpdateNoteSchema }),
  async (req, res, next) => {
    try {
      const noteId = parseInt(req.params.id, 10);
      const noteData = req.body;
      const updatedNote = await noteService.updateNote(noteId, noteData);

      if (!updatedNote) {
        throw new NotFoundError(`Note with ID ${noteId} not found`);
      }

      res.json({ response: updatedNote });
    } catch (error) {
      next(error);
    }
  }
);

// Delete a note
router.delete("/:id", async (req, res, next) => {
  try {
    const noteId = parseInt(req.params.id, 10);
    const success = await noteService.deleteNote(noteId);

    if (!success) {
      throw new NotFoundError(`Note with ID ${noteId} not found`);
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
