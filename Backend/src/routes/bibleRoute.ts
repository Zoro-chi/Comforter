import express, { Request, Response } from 'express';
import Book from '../db/pg/models/book';
import Chapter from '../db/pg/models/chapter';
import Verse from '../db/pg/models/verse';
import { BookDTO, ChapterDTO, VerseDTO } from '../dto';

const router = express.Router();

router.get('/books', async (req: Request, res: Response) => {
  const books = await Book.findAll();
  const bookDTOs: BookDTO[] = books.map(book => ({
    id: book.id.toString(),
    name: book.name,
    abbreviation: book.abbreviation,
  }));
  res.status(200).json(bookDTOs);
});

router.get('/books/:bookId/chapters', async (req: Request, res: Response) => {
  const { bookId } = req.params;
  const chapters = await Chapter.findAll({ where: { book_id: bookId } });
  const chapterDTOs: ChapterDTO[] = chapters.map(chapter => ({
    id: chapter.id.toString(),
    book_id: chapter.book_id.toString(),
    chapter_number: chapter.chapter_number,
  }));
  res.status(200).json(chapterDTOs);
});

router.get('/chapters/:chapterId/verses', async (req: Request, res: Response) => {
  const { chapterId } = req.params;
  const verses = await Verse.findAll({ where: { chapter: chapterId } });
  const verseDTOs: VerseDTO[] = verses.map(verse => ({
    id: verse.id.toString(),
    book_id: verse.book_id.toString(),
    chapter: verse.chapter,
    verse: verse.verse,
    text: verse.text,
  }));
  res.status(200).json(verseDTOs);
});

export default router;