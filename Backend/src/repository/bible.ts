import Sequelize from "sequelize";
import { sequelize } from "../db/pg/connection";
import { Model, ModelStatic } from "sequelize/types";

// Import KJV models
import KJVBook from "../db/pg/models/KJV_books";
import KJVChapter from "../db/pg/models/KJV_chapters";
import KJVVerse from "../db/pg/models/KJV_verses";
import Translation from "../db/pg/models/translation";

// Create interfaces for common model requirements
interface BookModel extends Model {
  id: number;
  book_number: number;
  name: string;
  abbreviation: string;
}

interface ChapterModel extends Model {
  id: number;
  book_id: number;
  chapter_number: number;
}

interface VerseModel extends Model {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
}

// Dynamic model selection helper
const getModels = (translationCode = "KJV") => {
  let BookModel: ModelStatic<any> = KJVBook;
  let ChapterModel: ModelStatic<any> = KJVChapter;
  let VerseModel: ModelStatic<any> = KJVVerse;

  // Check if we're working with a specific translation prefix
  if (translationCode !== "KJV") {
    try {
      // Dynamic imports for other translations (note: using plural form for consistency)
      BookModel = require(`../db/pg/models/${translationCode}_books`).default;
      ChapterModel =
        require(`../db/pg/models/${translationCode}_chapters`).default;
      VerseModel = require(`../db/pg/models/${translationCode}_verses`).default;
    } catch (error) {
      console.error(
        `Models for translation ${translationCode} not found, falling back to KJV`
      );
      // Fall back to KJV if models don't exist
    }
  }

  return {
    Book: BookModel,
    Chapter: ChapterModel,
    Verse: VerseModel,
  };
};

// Get available translations
export const getAvailableTranslations = async () => {
  return await Translation.findAll();
};

// Get all books with translation filter
export const getAllBooks = async (translationCode = "KJV") => {
  const { Book } = getModels(translationCode);

  return await Book.findAll({
    order: [["book_number", "ASC"]],
  });
};

export const getBookById = async (id: string, translationCode = "KJV") => {
  const { Book } = getModels(translationCode);

  return await Book.findOne({
    where: { id },
  });
};

export const getBookByName = async (
  bookName: string,
  translationCode = "KJV"
) => {
  const { Book } = getModels(translationCode);

  // Initial normalization - trim and lowercase
  const normalizedInput = bookName.trim().toLowerCase();

  // Create variations that match your database format (no spaces)
  const variations = [
    normalizedInput, // original input: "1john"
    normalizedInput.replace(/^(\d)\s+/, "$1"), // remove space: "1 john" -> "1john"
    normalizedInput.replace(/^first\s*/, "1"), // "first john" -> "1john"
    normalizedInput.replace(/^second\s*/, "2"), // "second john" -> "2john"
    normalizedInput.replace(/^third\s*/, "3"), // "third john" -> "3john"
    // Special case for Song of Solomon
    normalizedInput === "song" ? "song of solomon" : normalizedInput,
    normalizedInput === "songs" ? "song of solomon" : normalizedInput,
  ];

  // Try each variation
  for (const variant of variations) {
    // Try name match
    const book = await Book.findOne({
      where: Sequelize.where(
        Sequelize.fn("LOWER", Sequelize.col("name")),
        "=",
        variant
      ),
    });

    if (book) return book;

    // Try abbreviation match
    const abbrevBook = await Book.findOne({
      where: Sequelize.where(
        Sequelize.fn("LOWER", Sequelize.col("abbreviation")),
        "=",
        variant
      ),
    });

    if (abbrevBook) return abbrevBook;
  }

  // No match found
  return null;
};

export const getChaptersByBookId = async (
  bookId: string,
  translationCode = "KJV"
) => {
  const { Chapter } = getModels(translationCode);

  return await Chapter.findAll({
    where: { book_id: bookId },
    order: [["chapter_number", "ASC"]],
  });
};

export const getChapterByBookIdAndNumber = async (
  bookId: string,
  chapterNumber: number,
  translationCode = "KJV"
) => {
  const { Chapter } = getModels(translationCode);

  return await Chapter.findOne({
    where: { book_id: bookId, chapter_number: chapterNumber },
  });
};

export const getVersesByChapterId = async (
  chapterId: string,
  translationCode = "KJV"
) => {
  const { Chapter, Verse } = getModels(translationCode);

  // First, get the chapter details by ID
  const chapter = await Chapter.findByPk(chapterId);

  if (!chapter) {
    throw new Error(`Chapter with ID ${chapterId} not found`);
  }

  // Then find all verses matching the book_id and chapter_number
  return await Verse.findAll({
    where: {
      book_id: chapter.book_id,
      chapter: chapter.chapter_number,
    },
    order: [["verse", "ASC"]],
  });
};

export const getVerseByChapterIdAndNumber = async (
  chapterId: string,
  verseNumber: number,
  translationCode = "KJV"
) => {
  const { Chapter, Verse } = getModels(translationCode);

  // First, get the chapter details by ID
  const chapter = await Chapter.findByPk(chapterId);

  if (!chapter) {
    throw new Error(`Chapter with ID ${chapterId} not found`);
  }

  // Then find the specific verse matching the book_id, chapter_number, and verse number
  return await Verse.findOne({
    where: {
      book_id: chapter.book_id,
      chapter: chapter.chapter_number,
      verse: verseNumber,
    },
  });
};

export const searchBibleVerses = async (
  query: string,
  translationCode = "KJV",
  page = 1,
  limit = 20
) => {
  const { Verse, Book } = getModels(translationCode);
  const offset = (page - 1) * limit;

  return await Verse.findAll({
    where: Sequelize.literal(
      `to_tsvector('english', text) @@ plainto_tsquery('english', :query)`
    ),
    replacements: { query },
    include: [
      {
        model: Book,
        attributes: ["name"],
      },
    ],
    limit,
    offset,
    order: [
      ["book_id", "ASC"],
      ["chapter", "ASC"],
      ["verse", "ASC"],
    ],
  });
};
