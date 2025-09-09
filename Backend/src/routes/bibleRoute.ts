import express, { NextFunction, Request, Response } from "express";
import * as service from "../service/bibleService";

const router = express.Router();

// Get available translations
router.get(
  "/translations",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchTranslations();
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default route for books (uses KJV)
router.get(
  "/books",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchAllBooks("KJV");
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Books with specific translation
router.get(
  "/:translation/books",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchAllBooks(req.params.translation);
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default route for book by name (uses KJV)
router.get(
  "/books/name/:name",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchBookByName(req.params.name, "KJV");
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Book by name with specific translation
router.get(
  "/:translation/books/name/:name",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchBookByName(
        req.params.name,
        req.params.translation
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default route for chapters by book (uses KJV)
router.get(
  "/books/:bookName/chapters",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchChaptersByBookName(
        req.params.bookName,
        "KJV"
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Chapters by book with specific translation
router.get(
  "/:translation/books/:bookName/chapters",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchChaptersByBookName(
        req.params.bookName,
        req.params.translation
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default route for specific chapter (uses KJV)
router.get(
  "/books/:bookName/chapters/:chapterNumber",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchChapterByBookNameAndNumber(
        req.params.bookName,
        Number(req.params.chapterNumber),
        "KJV"
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Specific chapter with translation
router.get(
  "/:translation/books/:bookName/chapters/:chapterNumber",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchChapterByBookNameAndNumber(
        req.params.bookName,
        Number(req.params.chapterNumber),
        req.params.translation
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default route for verses by chapter (uses KJV)
router.get(
  "/books/:bookName/chapters/:chapterNumber/verses",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchVersesByBookNameAndChapter(
        req.params.bookName,
        Number(req.params.chapterNumber),
        "KJV"
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Verses by chapter with translation
router.get(
  "/:translation/books/:bookName/chapters/:chapterNumber/verses",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchVersesByBookNameAndChapter(
        req.params.bookName,
        Number(req.params.chapterNumber),
        req.params.translation
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default route for specific verse (uses KJV)
router.get(
  "/books/:bookName/chapters/:chapterNumber/verses/:verseNumber",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchVerseByBookNameChapterAndVerse(
        req.params.bookName,
        Number(req.params.chapterNumber),
        Number(req.params.verseNumber),
        "KJV"
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Specific verse with translation
router.get(
  "/:translation/books/:bookName/chapters/:chapterNumber/verses/:verseNumber",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const response = await service.fetchVerseByBookNameChapterAndVerse(
        req.params.bookName,
        Number(req.params.chapterNumber),
        Number(req.params.verseNumber),
        req.params.translation
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Default search route (uses KJV)
router.post(
  "/search",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { query, page = 1, limit = 20 } = req.body;

      // Validate and limit pagination parameters to prevent abuse
      const validatedPage = Math.max(1, Math.floor(Number(page)));
      const validatedLimit = Math.min(
        100,
        Math.max(1, Math.floor(Number(limit)))
      );

      const response = await service.searchBible(
        query,
        "KJV",
        validatedPage,
        validatedLimit
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

// Search with translation
router.post(
  "/:translation/search",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { query, page = 1, limit = 20 } = req.body;

      // Validate and limit pagination parameters to prevent abuse
      const validatedPage = Math.max(1, Math.floor(Number(page)));
      const validatedLimit = Math.min(
        100,
        Math.max(1, Math.floor(Number(limit)))
      );

      const response = await service.searchBible(
        query,
        req.params.translation,
        validatedPage,
        validatedLimit
      );
      return res.status(200).json({ response });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
