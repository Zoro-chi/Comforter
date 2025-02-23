import express, { NextFunction, Request, Response } from 'express';
import * as service from '../service/bibleService';

const router = express.Router();

router.get('/books/name/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchBookByName(req.params.name);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/books/:bookId/chapters', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchChaptersByBookId(req.params.bookId);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/books/:bookId/chapters/:chapterNumber', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchChapterByBookIdAndNumber(req.params.bookId, Number(req.params.chapterNumber));
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/chapters/:chapterId/verses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchVersesByChapterId(req.params.chapterId);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.get('/chapters/:chapterId/verses/:verseNumber', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.fetchVerseByChapterIdAndNumber(req.params.chapterId, Number(req.params.verseNumber));
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

router.post('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await service.searchBible(req.body.query);
    return res.status(200).json({ response });
  } catch (error) {
    next(error);
  }
});

export default router;