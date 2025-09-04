import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface UserStatsAttributes {
  user_id: number;
  streak_count: number;
  streak_start_date?: Date;
  last_active_date?: Date;
  longest_streak: number;
  total_devotionals_completed: number;
  total_prayers: number;
  created_at?: Date;
  updated_at?: Date;
}

interface UserStatsCreationAttributes
  extends Optional<
    UserStatsAttributes,
    | "streak_count"
    | "longest_streak"
    | "total_devotionals_completed"
    | "total_prayers"
    | "created_at"
    | "updated_at"
  > {}

class UserStats
  extends Model<UserStatsAttributes, UserStatsCreationAttributes>
  implements UserStatsAttributes
{
  public user_id!: number;
  public streak_count!: number;
  public streak_start_date?: Date;
  public last_active_date?: Date;
  public longest_streak!: number;
  public total_devotionals_completed!: number;
  public total_prayers!: number;
  public created_at?: Date;
  public updated_at?: Date;
}

UserStats.init(
  {
    user_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      references: {
        model: "users",
        key: "id",
      },
      onDelete: "CASCADE",
    },
    streak_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
    },
    streak_start_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    last_active_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    longest_streak: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
    },
    total_devotionals_completed: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
    },
    total_prayers: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "UserStats",
    tableName: "user_stats",
    timestamps: false,
    underscored: true,
  }
);

export default UserStats;
