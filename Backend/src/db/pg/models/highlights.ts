import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import KJVVerse from "./KJV_verses";
import User from "./user";

interface HighlightAttributes {
  id: number;
  user_id: number;
  verse_id: number;
  color: string;
  created_at: Date;
  updated_at: Date;
}

interface HighlightCreationAttributes
  extends Optional<HighlightAttributes, "id" | "created_at" | "updated_at"> {}

class Highlight extends Model<
  HighlightAttributes,
  HighlightCreationAttributes
> {
  public id!: number;
  public user_id!: number;
  public verse_id!: number;
  public color!: string;
  public created_at!: Date;
  public updated_at!: Date;
}

Highlight.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
    },
    verse_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "KJV_verses",
        key: "id",
      },
    },
    color: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "yellow",
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "Highlight",
    tableName: "highlights",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Set up associations
Highlight.belongsTo(KJVVerse, { foreignKey: "verse_id" });
KJVVerse.hasMany(Highlight, { foreignKey: "verse_id" });

if (User) {
  Highlight.belongsTo(User, { foreignKey: "user_id" });
  User.hasMany(Highlight, { foreignKey: "user_id" });
}

export default Highlight;
