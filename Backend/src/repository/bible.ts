import Sequelize from 'sequelize';
import { sequelize } from '../db/pg/connection';
import { Model, ModelStatic } from 'sequelize/types';

// Import KJV models
import KJVBook from '../db/pg/models/KJV_books';
import KJVChapter from '../db/pg/models/KJV_chapters';
import KJVVerse from '../db/pg/models/KJV_verses';
import Translation from '../db/pg/models/translation';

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
const getModels = (translationCode = 'KJV') => {
  let BookModel: ModelStatic<any> = KJVBook;
  let ChapterModel: ModelStatic<any> = KJVChapter;
  let VerseModel: ModelStatic<any> = KJVVerse;
  
  // Check if we're working with a specific translation prefix
  if (translationCode !== 'KJV') {
    try {
      // Dynamic imports for other translations
      BookModel = require(`../db/pg/models/${translationCode}_book`).default;
      ChapterModel = require(`../db/pg/models/${translationCode}_chapter`).default;
      VerseModel = require(`../db/pg/models/${translationCode}_verse`).default;
    } catch (error) {
      console.error(`Models for translation ${translationCode} not found, falling back to KJV`);
      // Fall back to KJV if models don't exist
    }
  }
  
  return {
    Book: BookModel,
    Chapter: ChapterModel,
    Verse: VerseModel
  };
};

// Get available translations
export const getAvailableTranslations = async () => {
  return await Translation.findAll();
};

// Get all books with translation filter
export const getAllBooks = async (translationCode = 'KJV') => {
  const { Book } = getModels(translationCode);
  
  return await Book.findAll({
    order: [['book_number', 'ASC']]
  });
};

export const getBookById = async (id: string, translationCode = 'KJV') => {
  const { Book } = getModels(translationCode);
  
  return await Book.findOne({
    where: { id }
  });
};

export const getBookByName = async (name: string, translationCode = 'KJV') => {
  const { Book } = getModels(translationCode);
  
  return await Book.findOne({ 
    where: { name } 
  });
};

export const getChaptersByBookId = async (bookId: string, translationCode = 'KJV') => {
  const { Chapter } = getModels(translationCode);
  
  return await Chapter.findAll({ 
    where: { book_id: bookId },
    order: [['chapter_number', 'ASC']]
  });
};

export const getChapterByBookIdAndNumber = async (bookId: string, chapterNumber: number, translationCode = 'KJV') => {
  const { Chapter } = getModels(translationCode);
  
  return await Chapter.findOne({ 
    where: { book_id: bookId, chapter_number: chapterNumber } 
  });
};

export const getVersesByChapterId = async (chapterId: string, translationCode = 'KJV') => {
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
      chapter: chapter.chapter_number 
    },
    order: [['verse', 'ASC']]
  });
};

export const getVerseByChapterIdAndNumber = async (chapterId: string, verseNumber: number, translationCode = 'KJV') => {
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
      verse: verseNumber 
    }
  });
};

export const searchBibleVerses = async (query: string, translationCode = 'KJV') => {
  const { Verse, Book } = getModels(translationCode);

  return await Verse.findAll({
    where: Sequelize.literal(`to_tsvector('english', text) @@ plainto_tsquery('english', :query)`),
    replacements: { query },
    include: [{
      model: Book,
      attributes: ['name']
    }],
    limit: 10
  });
};