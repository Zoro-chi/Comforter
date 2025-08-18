import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface UserAttributes {
  id: number;
  firebaseUid: string;
  email: string | null;
  name: string;
  themePreference: string;
  notificationsEnabled: boolean;
  verified: boolean;
  preferences?: object;
  prayers?: object[];
  studyGroups?: object[];
  created_at?: Date;
  updated_at?: Date;
}

interface UserCreationAttributes
  extends Optional<
    UserAttributes,
    | "id"
    | "verified"
    | "themePreference"
    | "notificationsEnabled"
    | "created_at"
    | "updated_at"
  > {}

class User
  extends Model<UserAttributes, UserCreationAttributes>
  implements UserAttributes
{
  public id!: number;
  public firebaseUid!: string;
  public email!: string | null;
  public name!: string;
  public themePreference!: string;
  public notificationsEnabled!: boolean;
  public verified!: boolean;
  public preferences?: object;
  public prayers?: object[];
  public studyGroups?: object[];
  public created_at?: Date;
  public updated_at?: Date;
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    firebaseUid: {
      type: DataTypes.STRING(128),
      allowNull: false,
      unique: true,
      field: "firebase_uid",
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    themePreference: {
      type: DataTypes.STRING(10),
      defaultValue: "auto",
      field: "theme_preference",
    },
    notificationsEnabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: "notifications_enabled",
    },
    verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    preferences: {
      type: DataTypes.JSONB,
    },
    prayers: {
      type: DataTypes.JSONB,
    },
    studyGroups: {
      type: DataTypes.JSONB,
      field: "study_groups",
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
    modelName: "User",
    tableName: "users",
    timestamps: false, // Disable automatic timestamp handling
    underscored: true,
  }
);

export default User;
