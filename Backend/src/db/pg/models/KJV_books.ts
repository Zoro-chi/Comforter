import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { IBook } from './interface';
import Translation from './translation';

interface KJVBookAttributes {
  id: number;
  translation_id: number;
  book_number: number;
  name: string;
  abbreviation: string;
}

interface KJVBookCreationAttributes extends Optional<KJVBookAttributes, 'id'> {}

class KJVBook extends Model<KJVBookAttributes, KJVBookCreationAttributes> implements IBook {
  public id!: number;
  public translation_id!: number;
  public book_number!: number;
  public name!: string;
  public abbreviation!: string;
}

KJVBook.init(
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
        model: 'translations',
        key: 'id'
      }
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
    modelName: 'KJVBook',
    tableName: 'KJV_books',
    timestamps: false,
  }
);

// Set up associations
Translation.hasMany(KJVBook, { foreignKey: 'translation_id' });
KJVBook.belongsTo(Translation, { foreignKey: 'translation_id' });

export default KJVBook;