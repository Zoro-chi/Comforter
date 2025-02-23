import {
    getAllBooks,
    getBookById,
    getBookByName,
    getChaptersByBookId,
    getChapterByBookIdAndNumber,
    getVersesByChapterId,
    getVerseByChapterIdAndNumber,
    searchBibleVerses,
  } from '../repository/bible';
  import { BookDTO, ChapterDTO, VerseDTO } from '../dto';
  
  export const fetchAllBooks = async (): Promise<BookDTO[]> => {
    const books = await getAllBooks();
    return books.map(book => ({
      id: book.id.toString(),
      name: book.name,
      abbreviation: book.abbreviation,
    }));
  };
  
  export const fetchBookById = async (id: string): Promise<BookDTO | null> => {
    const book = await getBookById(id);
    if (book) {
      return {
        id: book.id.toString(),
        name: book.name,
        abbreviation: book.abbreviation,
      };
    }
    return null;
  };
  
  export const fetchBookByName = async (name: string): Promise<BookDTO | null> => {
    const book = await getBookByName(name);
    if (book) {
      return {
        id: book.id.toString(),
        name: book.name,
        abbreviation: book.abbreviation,
      };
    }
    return null;
  };
  
  export const fetchChaptersByBookId = async (bookId: string): Promise<ChapterDTO[]> => {
    const chapters = await getChaptersByBookId(bookId);
    return chapters.map(chapter => ({
      id: chapter.id.toString(),
      book_id: chapter.book_id.toString(),
      chapter_number: chapter.chapter_number,
    }));
  };
  
  export const fetchChapterByBookIdAndNumber = async (bookId: string, chapterNumber: number): Promise<ChapterDTO | null> => {
    const chapter = await getChapterByBookIdAndNumber(bookId, chapterNumber);
    if (chapter) {
      return {
        id: chapter.id.toString(),
        book_id: chapter.book_id.toString(),
        chapter_number: chapter.chapter_number,
      };
    }
    return null;
  };
  
  export const fetchVersesByChapterId = async (chapterId: string): Promise<VerseDTO[]> => {
    const verses = await getVersesByChapterId(chapterId);
    return verses.map(verse => ({
      id: verse.id.toString(),
      book_id: verse.book_id.toString(),
      chapter: verse.chapter,
      verse: verse.verse,
      text: verse.text,
    }));
  };
  
  export const fetchVerseByChapterIdAndNumber = async (chapterId: string, verseNumber: number): Promise<VerseDTO | null> => {
    const verse = await getVerseByChapterIdAndNumber(chapterId, verseNumber);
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

  export const searchBible = async (query: string) => {
    const verses = await searchBibleVerses(query);
    return verses.map(verse => ({
      id: verse.id,
      book_id: verse.book_id,
      book_name: verse.Book?.name, // Use optional chaining
      chapter: verse.chapter,
      verse: verse.verse,
      text: verse.text,
    }));
  };