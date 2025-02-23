import Sequelize from 'sequelize';

import Book from '../db/pg/models/book';
import Chapter from '../db/pg/models/chapter';
import Verse from '../db/pg/models/verse';

export const getAllBooks = async () => {
  return await Book.findAll();
};

export const getBookById = async (id: string) => {
  return await Book.findByPk(id);
};

export const getBookByName = async (name: string) => {
  return await Book.findOne({ where: { name } });
};

export const getChaptersByBookId = async (bookId: string) => {
  return await Chapter.findAll({ where: { book_id: bookId } });
};

export const getChapterByBookIdAndNumber = async (bookId: string, chapterNumber: number) => {
  return await Chapter.findOne({ where: { book_id: bookId, chapter_number: chapterNumber } });
};

export const getVersesByChapterId = async (chapterId: string) => {
  return await Verse.findAll({ where: { chapter: chapterId } });
};

export const getVerseByChapterIdAndNumber = async (chapterId: string, verseNumber: number) => {
  return await Verse.findOne({ where: { chapter: chapterId, verse: verseNumber } });
};

export const searchBibleVerses = async (query: string) => {
  return await Verse.findAll({
    where: Sequelize.literal(`to_tsvector('english', text) @@ plainto_tsquery('english', :query)`),
    replacements: { query },
    include: [{
      model: Book,
      attributes: ['name']
    }],
    limit: 10 // Adjust the limit as needed
  });
};