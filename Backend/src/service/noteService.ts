import { CreateNoteDTO, UpdateNoteDTO, NoteDTO } from "../dto/note";
import { APIError } from "../utils/error/errors";
import * as noteRepository from "../repository/noteRepository";

// Get all notes for a user
export const getNotesByUserId = async (userId: number): Promise<NoteDTO[]> => {
  try {
    const notes = await noteRepository.findAllByUserId(userId);

    return notes.map((note) => ({
      id: note.id,
      userId: note.user_id,
      verseId: note.verse_id.toString(),
      content: note.content,
      createdAt: note.created_at.toISOString(),
      updatedAt: note.updated_at.toISOString(),
    }));
  } catch (error) {
    throw new APIError(`Failed to fetch notes: ${(error as Error).message}`);
  }
};

// Get a specific note by ID
export const getNoteById = async (id: number): Promise<NoteDTO | null> => {
  try {
    const note = await noteRepository.findById(id);

    if (!note) {
      return null;
    }

    return {
      id: note.id,
      userId: note.user_id,
      verseId: note.verse_id.toString(),
      content: note.content,
      createdAt: note.created_at.toISOString(),
      updatedAt: note.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(`Failed to fetch note: ${(error as Error).message}`);
  }
};

// Create a new note
export const createNote = async (noteData: CreateNoteDTO): Promise<NoteDTO> => {
  try {
    // Check if the user already has a note for this verse
    const existingNote = await noteRepository.findByUserAndVerse(
      noteData.userId,
      parseInt(noteData.verseId)
    );

    if (existingNote) {
      throw new APIError("A note already exists for this verse");
    }

    const newNote = await noteRepository.create({
      user_id: noteData.userId,
      verse_id: parseInt(noteData.verseId),
      content: noteData.content,
    });

    return {
      id: newNote.id,
      userId: newNote.user_id,
      verseId: newNote.verse_id.toString(),
      content: newNote.content,
      createdAt: newNote.created_at.toISOString(),
      updatedAt: newNote.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(`Failed to create note: ${(error as Error).message}`);
  }
};

// Update a note
export const updateNote = async (
  id: number,
  noteData: UpdateNoteDTO
): Promise<NoteDTO | null> => {
  try {
    const [affectedRows, updatedNotes] = await noteRepository.update(id, {
      content: noteData.content,
    });

    if (affectedRows === 0 || updatedNotes.length === 0) {
      return null;
    }

    const note = updatedNotes[0];
    return {
      id: note.id,
      userId: note.user_id,
      verseId: note.verse_id.toString(),
      content: note.content,
      createdAt: note.created_at.toISOString(),
      updatedAt: note.updated_at.toISOString(),
    };
  } catch (error) {
    throw new APIError(`Failed to update note: ${(error as Error).message}`);
  }
};

// Delete a note
export const deleteNote = async (id: number): Promise<boolean> => {
  try {
    const rowsDeleted = await noteRepository.remove(id);
    return rowsDeleted > 0;
  } catch (error) {
    throw new APIError(`Failed to delete note: ${(error as Error).message}`);
  }
};
