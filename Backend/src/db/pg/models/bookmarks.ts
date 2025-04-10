import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import KJVVerse from "./KJV_verses";
import KJVChapter from "./KJV_chapters";
import User from "./user";

interface BookmarkAttributes {
  id: number;
  user_id: number;
  verse_id: number | null;
  chapter_id: number | null;
  name: string;
  created_at: Date;
  updated_at: Date;
}

interface BookmarkCreationAttributes
  extends Optional<BookmarkAttributes, "id" | "created_at" | "updated_at"> {}

class Bookmark extends Model<BookmarkAttributes, BookmarkCreationAttributes> {
  public id!: number;
  public user_id!: number;
  public verse_id!: number | null;
  public chapter_id!: number | null;
  public name!: string;
  public created_at!: Date;
  public updated_at!: Date;
}

Bookmark.init(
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
      allowNull: true,
      references: {
        model: "KJV_verses",
        key: "id",
      },
    },
    chapter_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "KJV_chapters",
        key: "id",
      },
    },
    name: {
      type: DataTypes.STRING,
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
    modelName: "Bookmark",
    tableName: "bookmarks",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Set up associations
if (KJVVerse) {
  Bookmark.belongsTo(KJVVerse, { foreignKey: "verse_id" });
  KJVVerse.hasMany(Bookmark, { foreignKey: "verse_id" });
}

if (KJVChapter) {
  Bookmark.belongsTo(KJVChapter, { foreignKey: "chapter_id" });
  KJVChapter.hasMany(Bookmark, { foreignKey: "chapter_id" });
}

if (User) {
  Bookmark.belongsTo(User, { foreignKey: "user_id" });
  User.hasMany(Bookmark, { foreignKey: "user_id" });
}

export default Bookmark;
