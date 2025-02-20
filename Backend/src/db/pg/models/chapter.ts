import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import Book from './book';

interface ChapterAttributes {
  id: number;
  book_id: number;
  chapter_number: number;
}

interface ChapterCreationAttributes extends Optional<ChapterAttributes, 'id'> {}

class Chapter extends Model<ChapterAttributes, ChapterCreationAttributes> implements ChapterAttributes {
  public id!: number;
  public book_id!: number;
  public chapter_number!: number;
}

Chapter.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    book_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    chapter_number: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'chapters',
  }
);

Chapter.belongsTo(Book, { foreignKey: 'book_id' });

export default Chapter;