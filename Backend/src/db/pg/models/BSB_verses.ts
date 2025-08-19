import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { IVerse } from "./interface";
import BSBBook from "./BSB_books";
import BSBChapter from "./BSB_chapters";

interface BSBVerseAttributes {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
}

interface BSBVerseCreationAttributes
  extends Optional<BSBVerseAttributes, "id"> {}

class BSBVerse
  extends Model<BSBVerseAttributes, BSBVerseCreationAttributes>
  implements IVerse
{
  public id!: number;
  public book_id!: number;
  public chapter!: number;
  public verse!: number;
  public text!: string;
}

BSBVerse.init(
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
    chapter: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "BSB_chapters",
        key: "id",
      },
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
    modelName: "BSBVerse",
    tableName: "BSB_verses",
    timestamps: false,
  }
);

// Set up associations
BSBBook.hasMany(BSBVerse, { foreignKey: "book_id" });
BSBVerse.belongsTo(BSBBook, { foreignKey: "book_id" });

BSBChapter.hasMany(BSBVerse, { foreignKey: "chapter" });
BSBVerse.belongsTo(BSBChapter, { foreignKey: "chapter" });

export default BSBVerse;
