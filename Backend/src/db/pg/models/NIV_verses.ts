import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { IVerse } from "./interface";
import NIVBook from "./NIV_books";
import NIVChapter from "./NIV_chapters";

interface NIVVerseAttributes {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
}

interface NIVVerseCreationAttributes
  extends Optional<NIVVerseAttributes, "id"> {}

class NIVVerse
  extends Model<NIVVerseAttributes, NIVVerseCreationAttributes>
  implements IVerse
{
  public id!: number;
  public book_id!: number;
  public chapter!: number;
  public verse!: number;
  public text!: string;
}

NIVVerse.init(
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
    chapter: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "NIV_chapters",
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
    modelName: "NIVVerse",
    tableName: "NIV_verses",
    timestamps: false,
  }
);

// Set up associations
NIVBook.hasMany(NIVVerse, { foreignKey: "book_id" });
NIVVerse.belongsTo(NIVBook, { foreignKey: "book_id" });

NIVChapter.hasMany(NIVVerse, { foreignKey: "chapter" });
NIVVerse.belongsTo(NIVChapter, { foreignKey: "chapter" });

export default NIVVerse;
