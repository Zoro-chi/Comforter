import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { IChapter } from './interface';
import KJVBook from './KJV_books';

interface KJVChapterAttributes {
  id: number;
  book_id: number;
  chapter_number: number;
}

interface KJVChapterCreationAttributes extends Optional<KJVChapterAttributes, 'id'> {}

class KJVChapter extends Model<KJVChapterAttributes, KJVChapterCreationAttributes> implements IChapter {
  public id!: number;
  public book_id!: number;
  public chapter_number!: number;
}

KJVChapter.init(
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
    chapter_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'KJVChapter',
    tableName: 'KJV_chapters',
    timestamps: false,
  }
);

// Set up associations
KJVBook.hasMany(KJVChapter, { foreignKey: 'book_id' });
KJVChapter.belongsTo(KJVBook, { foreignKey: 'book_id' });

export default KJVChapter;