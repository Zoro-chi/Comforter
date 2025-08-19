import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { IChapter } from "./interface";
import BSBBook from "./BSB_books";

interface BSBChapterAttributes {
  id: number;
  book_id: number;
  chapter_number: number;
}

interface BSBChapterCreationAttributes
  extends Optional<BSBChapterAttributes, "id"> {}

class BSBChapter
  extends Model<BSBChapterAttributes, BSBChapterCreationAttributes>
  implements IChapter
{
  public id!: number;
  public book_id!: number;
  public chapter_number!: number;
}

BSBChapter.init(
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
        model: "BSB_books",
        key: "id",
      },
    },
    chapter_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "BSBChapter",
    tableName: "BSB_chapters",
    timestamps: false,
  }
);

// Set up associations
BSBBook.hasMany(BSBChapter, { foreignKey: "book_id" });
BSBChapter.belongsTo(BSBBook, { foreignKey: "book_id" });

export default BSBChapter;
