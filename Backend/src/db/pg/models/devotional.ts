import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';

interface DevotionalAttributes {
  id: number;
  title: string;
  content: string;
  userId: number;
  // date: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface DevotionalCreationAttributes extends Optional<DevotionalAttributes, 'id'> {}

class Devotional extends Model<DevotionalAttributes, DevotionalCreationAttributes> implements DevotionalAttributes {
  public id!: number;
  public title!: string;
  public content!: string;
  public userId!: number;
  // public date!: Date;
  public createdAt!: Date;
  public updatedAt!: Date;
}

Devotional.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    // date: {
    //   type: DataTypes.DATE,
    //   allowNull: false,
    // },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'Devotional',
    tableName: 'devotionals',
    timestamps: true,
  }
);

export default Devotional;