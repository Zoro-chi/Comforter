import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { IVerse } from './interface';
import KJVBook from './KJV_books';
import KJVChapter from './KJV_chapters';

interface KJVVerseAttributes {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
}

interface KJVVerseCreationAttributes extends Optional<KJVVerseAttributes, 'id'> {}

class KJVVerse extends Model<KJVVerseAttributes, KJVVerseCreationAttributes> implements IVerse {
  public id!: number;
  public book_id!: number;
  public chapter!: number;
  public verse!: number;
  public text!: string;
}

KJVVerse.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    book_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'KJV_books',
        key: 'id'
      }
    },
    chapter: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'KJV_chapters',
        key: 'id'
      }
    },
    verse: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'KJVVerse',
    tableName: 'KJV_verses',
    timestamps: false,
  }
);

// Set up associations
KJVBook.hasMany(KJVVerse, { foreignKey: 'book_id' });
KJVVerse.belongsTo(KJVBook, { foreignKey: 'book_id' });

KJVChapter.hasMany(KJVVerse, { foreignKey: 'chapter' });
KJVVerse.belongsTo(KJVChapter, { foreignKey: 'chapter' });

export default KJVVerse;