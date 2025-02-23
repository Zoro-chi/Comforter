import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import User from './user';

interface PreferenceAttributes {
  id: number;
  userId: number;
  preferences: object; // Change this to object to store JSON data
}

interface PreferenceCreationAttributes extends Optional<PreferenceAttributes, 'id'> {}

class Preference extends Model<PreferenceAttributes, PreferenceCreationAttributes> implements PreferenceAttributes {
  public id!: number;
  public userId!: number;
  public preferences!: object; // Change this to object to store JSON data
}

Preference.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    preferences: {
      type: DataTypes.JSON, // Use JSON data type
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'Preference',
    tableName: 'preferences',
    timestamps: true,
  }
);

User.hasMany(Preference, { foreignKey: 'userId' });
Preference.belongsTo(User, { foreignKey: 'userId' });

export default Preference;