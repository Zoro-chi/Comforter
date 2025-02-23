import { DataTypes, Model, Optional, Association } from 'sequelize';
import { sequelize } from '../connection';
import Chapter from './chapter';
import Book from './book';

interface VerseAttributes {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
  tsvector: string;      // For full text search
}

interface VerseCreationAttributes extends Optional<VerseAttributes, 'id' | 'tsvector'> {}

class Verse extends Model<VerseAttributes, VerseCreationAttributes> implements VerseAttributes {
  public id!: number;
  public book_id!: number;
  public chapter!: number;
  public verse!: number;
  public text!: string;
  public tsvector!: string;

  // Add this line to define the association
  public readonly Book?: Book;

  public static associations: {
    Book: Association<Verse, Book>;
  };
}

Verse.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    book_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    chapter: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    verse: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    tsvector: {
      type: DataTypes.TSVECTOR,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'Verse',
    tableName: 'KJV_verses',
    timestamps: false,
  }
);

Book.hasMany(Verse, { foreignKey: 'book_id' });
Chapter.hasMany(Verse, { foreignKey: 'chapter' });
Verse.belongsTo(Book, { foreignKey: 'book_id' });
Verse.belongsTo(Chapter, { foreignKey: 'chapter' });

export default Verse;