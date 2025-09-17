import {
  getAllBooks,
  getBookById,
  getBookByName,
  getChaptersByBookId,
  getChapterByBookIdAndNumber,
  getVersesByChapterId,
  getVerseByChapterIdAndNumber,
  searchBibleVerses,
  getAvailableTranslations,
} from "../repository/bible";
import { BookDTO, ChapterDTO, VerseDTO } from "../dto";

export const fetchTranslations = async () => {
  const translations = await getAvailableTranslations();
  return translations.map((translation) => ({
    id: translation.id.toString(),
    code: translation.code,
    name: translation.name,
    description: translation.description,
    license: translation.license,
  }));
};

export const fetchAllBooks = async (
  translation = "KJV"
): Promise<BookDTO[]> => {
  const books = await getAllBooks(translation);
  return books.map((book) => ({
    id: book.id.toString(),
    name: book.name,
    abbreviation: book.abbreviation,
    translation: translation,
  }));
};

export const fetchBookById = async (
  id: string,
  translation = "KJV"
): Promise<BookDTO | null> => {
  const book = await getBookById(id, translation);
  if (book) {
    return {
      id: book.id.toString(),
      name: book.name,
      abbreviation: book.abbreviation,
      translation: translation,
    };
  }
  return null;
};

export const fetchBookByName = async (
  name: string,
  translation = "KJV"
): Promise<BookDTO | null> => {
  const book = await getBookByName(name, translation);
  if (book) {
    return {
      id: book.id.toString(),
      name: book.name,
      abbreviation: book.abbreviation,
      translation: translation,
    };
  }
  return null;
};

export const fetchChaptersByBookId = async (
  bookId: string,
  translation = "KJV"
): Promise<ChapterDTO[]> => {
  const chapters = await getChaptersByBookId(bookId, translation);
  return chapters.map((chapter) => ({
    id: chapter.id.toString(),
    book_id: chapter.book_id.toString(),
    chapter_number: chapter.chapter_number,
  }));
};

export const fetchChapterByBookIdAndNumber = async (
  bookId: string,
  chapterNumber: number,
  translation = "KJV"
): Promise<ChapterDTO | null> => {
  const chapter = await getChapterByBookIdAndNumber(
    bookId,
    chapterNumber,
    translation
  );
  if (chapter) {
    return {
      id: chapter.id.toString(),
      book_id: chapter.book_id.toString(),
      chapter_number: chapter.chapter_number,
    };
  }
  return null;
};

export const fetchVersesByChapterId = async (
  chapterId: string,
  translation = "KJV"
): Promise<VerseDTO[]> => {
  const verses = await getVersesByChapterId(chapterId, translation);
  return verses.map((verse) => ({
    id: verse.id.toString(),
    book_id: verse.book_id.toString(),
    chapter: verse.chapter,
    verse: verse.verse,
    text: verse.text,
  }));
};

export const fetchVerseByChapterIdAndNumber = async (
  chapterId: string,
  verseNumber: number,
  translation = "KJV"
): Promise<VerseDTO | null> => {
  const verse = await getVerseByChapterIdAndNumber(
    chapterId,
    verseNumber,
    translation
  );
  if (verse) {
    return {
      id: verse.id.toString(),
      book_id: verse.book_id.toString(),
      chapter: verse.chapter,
      verse: verse.verse,
      text: verse.text,
    };
  }
  return null;
};

export const searchBible = async (
  query: string,
  translation = "KJV",
  page = 1,
  limit = 20
) => {
  // console.log(
  //   `[bibleService] Search query: "${query}", translation: ${translation}, page: ${page}, limit: ${limit}`
  // );

  const verses = await searchBibleVerses(query, translation, page, limit);

  // console.log(`[bibleService] Found ${verses.length} verses for page ${page}`);

  return verses.map((verse) => ({
    id: verse.id,
    verse_id: verse.id,
    book_id: verse.book_id,
    book_name: verse.Book?.name,
    chapter: verse.chapter,
    verse: verse.verse,
    text: verse.text,
    translation: translation,
  }));
};

// Recently added functions
export const fetchChaptersByBookName = async (
  bookName: string,
  translation = "KJV"
): Promise<ChapterDTO[]> => {
  const book = await getBookByName(bookName, translation);
  if (!book) {
    throw new Error(
      `Book "${bookName}" not found in ${translation} translation`
    );
  }

  return fetchChaptersByBookId(book.id.toString(), translation);
};

export const fetchChapterByBookNameAndNumber = async (
  bookName: string,
  chapterNumber: number,
  translation = "KJV"
): Promise<ChapterDTO | null> => {
  const book = await getBookByName(bookName, translation);
  if (!book) {
    throw new Error(
      `Book "${bookName}" not found in ${translation} translation`
    );
  }

  return fetchChapterByBookIdAndNumber(
    book.id.toString(),
    chapterNumber,
    translation
  );
};

export const fetchVersesByBookNameAndChapter = async (
  bookName: string,
  chapterNumber: number,
  translation = "KJV"
): Promise<VerseDTO[]> => {
  const book = await getBookByName(bookName, translation);
  if (!book) {
    throw new Error(
      `Book "${bookName}" not found in ${translation} translation`
    );
  }

  const chapter = await getChapterByBookIdAndNumber(
    book.id.toString(),
    chapterNumber,
    translation
  );
  if (!chapter) {
    throw new Error(`Chapter ${chapterNumber} not found in book "${bookName}"`);
  }

  return fetchVersesByChapterId(chapter.id.toString(), translation);
};

export const fetchVerseByBookNameChapterAndVerse = async (
  bookName: string,
  chapterNumber: number,
  verseNumber: number,
  translation = "KJV"
): Promise<VerseDTO | null> => {
  const book = await getBookByName(bookName, translation);
  if (!book) {
    throw new Error(
      `Book "${bookName}" not found in ${translation} translation`
    );
  }

  const chapter = await getChapterByBookIdAndNumber(
    book.id.toString(),
    chapterNumber,
    translation
  );
  if (!chapter) {
    throw new Error(`Chapter ${chapterNumber} not found in book "${bookName}"`);
  }

  return fetchVerseByChapterIdAndNumber(
    chapter.id.toString(),
    verseNumber,
    translation
  );
};
