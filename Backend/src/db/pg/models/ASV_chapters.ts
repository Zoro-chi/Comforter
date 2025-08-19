import { DataTypes, Model } from "sequelize";
import { sequelize } from "../connection";

class ASV_Chapter extends Model {
  public id!: number;
  public book_id!: number;
  public chapter_number!: number;
}

ASV_Chapter.init(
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
        model: "ASV_books",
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
    modelName: "ASV_Chapter",
    tableName: "ASV_chapters",
    timestamps: false,
  }
);

export default ASV_Chapter;
