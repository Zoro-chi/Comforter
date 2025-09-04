import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface UserActivityAttributes {
  id: string;
  user_id: number;
  activity_date: Date;
  activity_type: string;
  metadata?: object;
  created_at?: Date;
}

interface UserActivityCreationAttributes
  extends Optional<UserActivityAttributes, "id" | "created_at"> {}

class UserActivity
  extends Model<UserActivityAttributes, UserActivityCreationAttributes>
  implements UserActivityAttributes
{
  public id!: string;
  public user_id!: number;
  public activity_date!: Date;
  public activity_type!: string;
  public metadata?: object;
  public created_at?: Date;
}

UserActivity.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
      onDelete: "CASCADE",
    },
    activity_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    activity_type: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "UserActivity",
    tableName: "user_activity",
    timestamps: false,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ["user_id", "activity_date", "activity_type"],
      },
      {
        fields: ["user_id", "activity_date"],
      },
      {
        fields: ["activity_type"],
      },
    ],
  }
);

export default UserActivity;
