import { Model } from 'sequelize';

export interface IBook extends Model {
  id: number;
  translation_id: number; 
  book_number: number;
  name: string;
  abbreviation: string;
}

export interface IChapter extends Model {
  id: number;
  book_id: number;
  chapter_number: number;
}

export interface IVerse extends Model {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
}