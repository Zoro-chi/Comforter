import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import KJVVerse from "./KJV_verses";
import KJVChapter from "./KJV_chapters";
import User from "./user";

interface BookmarkAttributes {
  id: number;
  user_id: number; // Changed to number to match users.id
  verse_id?: number | null;
  chapter_id?: number | null;
  title: string;
  description?: string;
  reference?: string; // Bible verse reference
  content?: string; // The actual content being bookmarked
  category?: string; // e.g., "verse", "devotional", "prayer"
  tags?: string[]; // Array of tags stored as JSON
  created_at: Date;
  updated_at: Date;
}

interface BookmarkCreationAttributes
  extends Optional<BookmarkAttributes, "id" | "created_at" | "updated_at"> {}

class Bookmark extends Model<BookmarkAttributes, BookmarkCreationAttributes> {
  public id!: number;
  public user_id!: number; // Changed to number
  public verse_id?: number | null;
  public chapter_id?: number | null;
  public title!: string;
  public description?: string;
  public reference?: string;
  public content?: string;
  public category?: string;
  public tags?: string[];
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
      type: DataTypes.INTEGER, // Use INTEGER to match users.id
      allowNull: false,
      // Removed foreign key constraint to allow anonymous users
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
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reference: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    tags: {
      type: DataTypes.JSON,
      allowNull: true,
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
