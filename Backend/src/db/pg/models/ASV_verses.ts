import { DataTypes, Model } from "sequelize";
import { sequelize } from "../connection";

class ASV_Verse extends Model {
  public id!: number;
  public book_id!: number;
  public chapter!: number;
  public verse!: number;
  public text!: string;
}

ASV_Verse.init(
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
  },
  {
    sequelize,
    modelName: "ASV_Verse",
    tableName: "ASV_verses",
    timestamps: false,
  }
);

export default ASV_Verse;
