import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import User from './user';

interface StudyGroupAttributes {
  id: number;
  userId: number;
  name: string;
  description: string;
  members: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Make id optional in creation
export interface StudyGroupCreationAttributes extends Optional<StudyGroupAttributes, 'id'> {}

class StudyGroup extends Model<StudyGroupAttributes, StudyGroupCreationAttributes> implements StudyGroupAttributes {
  public id!: number;
  public userId!: number;
  public name!: string;
  public description!: string;
  public members!: string[];
  public createdAt!: Date;
  public updatedAt!: Date;
}

StudyGroup.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: User,
        key: 'id'
      }
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    members: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: []
    },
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
    modelName: 'StudyGroup',
    tableName: 'study_groups',
    timestamps: true,
  }
);

User.hasMany(StudyGroup, { foreignKey: 'userId' });
StudyGroup.belongsTo(User, { foreignKey: 'userId' });

export default StudyGroup;