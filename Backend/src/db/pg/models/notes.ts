import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import KJVVerse from "./KJV_verses";
import User from "./user";

interface NoteAttributes {
  id: number;
  user_id: number;
  verse_id: number;
  content: string;
  created_at: Date;
  updated_at: Date;
}

interface NoteCreationAttributes
  extends Optional<NoteAttributes, "id" | "created_at" | "updated_at"> {}

class Note extends Model<NoteAttributes, NoteCreationAttributes> {
  public id!: number;
  public user_id!: number;
  public verse_id!: number;
  public content!: string;
  public created_at!: Date;
  public updated_at!: Date;
}

Note.init(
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
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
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
    modelName: "Note",
    tableName: "notes",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Set up associations
Note.belongsTo(KJVVerse, { foreignKey: "verse_id" });
KJVVerse.hasMany(Note, { foreignKey: "verse_id" });

if (User) {
  Note.belongsTo(User, { foreignKey: "user_id" });
  User.hasMany(Note, { foreignKey: "user_id" });
}

export default Note;
