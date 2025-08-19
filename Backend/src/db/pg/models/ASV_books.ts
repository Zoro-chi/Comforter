import { DataTypes, Model } from "sequelize";
import { sequelize } from "../connection";

class ASV_Book extends Model {
  public id!: number;
  public translation_id!: number;
  public book_number!: number;
  public name!: string;
  public abbreviation!: string;
}

ASV_Book.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    translation_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    book_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    abbreviation: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "ASV_Book",
    tableName: "ASV_books",
    timestamps: false,
  }
);

export default ASV_Book;
