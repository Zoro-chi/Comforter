import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { IBook } from "./interface";
import Translation from "./translation";

interface NIVBookAttributes {
  id: number;
  translation_id: number;
  book_number: number;
  name: string;
  abbreviation: string;
}

interface NIVBookCreationAttributes extends Optional<NIVBookAttributes, "id"> {}

class NIVBook
  extends Model<NIVBookAttributes, NIVBookCreationAttributes>
  implements IBook
{
  public id!: number;
  public translation_id!: number;
  public book_number!: number;
  public name!: string;
  public abbreviation!: string;
}

NIVBook.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    translation_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "translations",
        key: "id",
      },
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
    modelName: "NIVBook",
    tableName: "NIV_books",
    timestamps: false,
  }
);

// Set up associations
Translation.hasMany(NIVBook, { foreignKey: "translation_id" });
NIVBook.belongsTo(Translation, { foreignKey: "translation_id" });

export default NIVBook;
