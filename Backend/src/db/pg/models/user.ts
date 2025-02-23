import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';

interface UserAttributes {
  id: number;
  email: string;
  password: string;
  name: string;
  verified: boolean;
  verificationCode?: string;
  preferences?: object[];
  prayers?: object[];
  studyGroups?: object[];
}

interface UserCreationAttributes extends Optional<UserAttributes, 'id' | 'verified'> {}

class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  public id!: number;
  public email!: string;
  public password!: string;
  public name!: string;
  public verified!: boolean;
  public verificationCode?: string;
  public preferences?: object[];
  public prayers?: object[];
  public studyGroups?: object[];
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    verificationCode: {
      type: DataTypes.STRING,
    },
    preferences: {
      type: DataTypes.JSONB,
    },
    prayers: {
      type: DataTypes.JSONB,
    },
    studyGroups: {
      type: DataTypes.JSONB,
    },
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    timestamps: true,
  }
);

export default User;