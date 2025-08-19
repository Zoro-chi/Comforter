import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { IBook } from "./interface";
import Translation from "./translation";

interface BSBBookAttributes {
  id: number;
  translation_id: number;
  book_number: number;
  name: string;
  abbreviation: string;
}

interface BSBBookCreationAttributes extends Optional<BSBBookAttributes, "id"> {}

class BSBBook
  extends Model<BSBBookAttributes, BSBBookCreationAttributes>
  implements IBook
{
  public id!: number;
  public translation_id!: number;
  public book_number!: number;
  public name!: string;
  public abbreviation!: string;
}

BSBBook.init(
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
    modelName: "BSBBook",
    tableName: "BSB_books",
    timestamps: false,
  }
);

// Set up associations with Translation
Translation.hasMany(BSBBook, { foreignKey: "translation_id" });
BSBBook.belongsTo(Translation, { foreignKey: "translation_id" });

export default BSBBook;
