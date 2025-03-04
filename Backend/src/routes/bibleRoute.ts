import express, { NextFunction, Request, Response } from 'express';
import * as service from '../service/bibleService';

const router = express.Router();

// Get available translations
router.get('/translations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchTranslations();
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default route for books (uses KJV)
router.get('/books', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchAllBooks('KJV');
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Books with specific translation
router.get('/:translation/books', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchAllBooks(req.params.translation);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default route for book by name (uses KJV)
router.get('/books/name/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchBookByName(req.params.name, 'KJV');
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Book by name with specific translation
router.get('/:translation/books/name/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchBookByName(req.params.name, req.params.translation);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default route for chapters by book (uses KJV)
router.get('/books/:bookId/chapters', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchChaptersByBookId(req.params.bookId, 'KJV');
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Chapters by book with specific translation
router.get('/:translation/books/:bookId/chapters', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchChaptersByBookId(req.params.bookId, req.params.translation);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default route for specific chapter (uses KJV)
router.get('/books/:bookId/chapters/:chapterNumber', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchChapterByBookIdAndNumber(
      req.params.bookId, 
      Number(req.params.chapterNumber),
      'KJV'
    );
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Specific chapter with translation
router.get('/:translation/books/:bookId/chapters/:chapterNumber', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchChapterByBookIdAndNumber(
      req.params.bookId, 
      Number(req.params.chapterNumber),
      req.params.translation
    );
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default route for verses by chapter (uses KJV)
router.get('/chapters/:chapterId/verses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchVersesByChapterId(req.params.chapterId, 'KJV');
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Verses by chapter with translation
router.get('/:translation/chapters/:chapterId/verses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchVersesByChapterId(req.params.chapterId, req.params.translation);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default route for specific verse (uses KJV)
router.get('/chapters/:chapterId/verses/:verseNumber', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchVerseByChapterIdAndNumber(
      req.params.chapterId, 
      Number(req.params.verseNumber),
      'KJV'
    );
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Specific verse with translation
router.get('/:translation/chapters/:chapterId/verses/:verseNumber', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchVerseByChapterIdAndNumber(
      req.params.chapterId, 
      Number(req.params.verseNumber),
      req.params.translation
    );
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Default search route (uses KJV)
router.post('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.searchBible(req.body.query, 'KJV');
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

// Search with translation
router.post('/:translation/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.searchBible(req.body.query, req.params.translation);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;