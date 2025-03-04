import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../connection';

class Translation extends Model {
  public id!: number;
  public code!: string;
  public name!: string;
  public description!: string;
  public license!: string;
}

Translation.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    code: {
      type: DataTypes.STRING(10),
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    license: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'Translation',
    tableName: 'translations',
    timestamps: false,
  }
);

export default Translation;