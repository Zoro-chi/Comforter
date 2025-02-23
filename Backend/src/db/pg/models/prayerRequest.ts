// import { DataTypes, Model, Optional } from 'sequelize';
// import { sequelize } from '../connection';

// interface PrayerAttributes {
//   id: number;
//   userId: number;
//   content: string;
//   createdAt: Date;
//   updatedAt: Date;
// }

// export interface PrayerCreationAttributes extends Optional<PrayerAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

// class Prayer extends Model<PrayerAttributes, PrayerCreationAttributes> implements PrayerAttributes {
//   public id!: number;
//   public userId!: number;
//   public content!: string;
//   public createdAt!: Date;
//   public updatedAt!: Date;
// }

// Prayer.init(
//   {
//     id: {
//       type: DataTypes.INTEGER,
//       autoIncrement: true,
//       primaryKey: true,
//     },
//     userId: {
//       type: DataTypes.INTEGER,
//       allowNull: false,
//     },
//     content: {
//       type: DataTypes.STRING,
//       allowNull: false,
//     },
//     createdAt: {
//       type: DataTypes.DATE,
//       allowNull: false,
//       defaultValue: DataTypes.NOW,
//     },
//     updatedAt: {
//       type: DataTypes.DATE,
//       allowNull: false,
//       defaultValue: DataTypes.NOW,
//     },
//   },
//   {
//     sequelize,
//     modelName: 'Prayer',
//     tableName: 'prayers',
//     timestamps: true,
//   }
// );

// export default Prayer;



import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import User from './user';

interface PrayerRequestAttributes {
  id: number;
  userId: number;
  content: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PrayerCreationAttributes extends Optional<PrayerRequestAttributes, 'id'> {}

class PrayerRequest extends Model<PrayerRequestAttributes, PrayerCreationAttributes> implements PrayerRequestAttributes {
  public id!: number;
  public userId!: number;
  public content!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

PrayerRequest.init(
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
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'PrayerRequest',
    tableName: 'prayer_requests',
    timestamps: true,
  }
);

User.hasMany(PrayerRequest, { foreignKey: 'userId' });
PrayerRequest.belongsTo(User, { foreignKey: 'userId' });

export default PrayerRequest;