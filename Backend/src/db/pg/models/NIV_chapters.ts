import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { IChapter } from "./interface";
import NIVBook from "./NIV_books";

interface NIVChapterAttributes {
  id: number;
  book_id: number;
  chapter_number: number;
}

interface NIVChapterCreationAttributes
  extends Optional<NIVChapterAttributes, "id"> {}

class NIVChapter
  extends Model<NIVChapterAttributes, NIVChapterCreationAttributes>
  implements IChapter
{
  public id!: number;
  public book_id!: number;
  public chapter_number!: number;
}

NIVChapter.init(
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
        model: "NIV_books",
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
    modelName: "NIVChapter",
    tableName: "NIV_chapters",
    timestamps: false,
  }
);

// Set up associations
NIVBook.hasMany(NIVChapter, { foreignKey: "book_id" });
NIVChapter.belongsTo(NIVBook, { foreignKey: "book_id" });

export default NIVChapter;
