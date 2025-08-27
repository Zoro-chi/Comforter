import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface PersonalizedDevotionalAttributes {
  id: number;
  userId: string;
  date: string; // YYYY-MM-DD format
  title: string;
  content: string;
  anchor_verse: string;
  daily_theme: string;
  action_step: string;
  reflection_question: string;
  user_preferences: any; // JSON object
  generation_timestamp: Date;
  // Video metadata fields
  video_id?: string;
  video_title?: string;
  video_url?: string;
  video_thumbnail?: string;
  video_channel_title?: string;
  video_description?: string;
  video_meta?: any; // JSON object for additional video metadata
  createdAt: Date;
  updatedAt: Date;
}

interface PersonalizedDevotionalCreationAttributes
  extends Optional<
    PersonalizedDevotionalAttributes,
    "id" | "createdAt" | "updatedAt"
  > {}

class PersonalizedDevotional
  extends Model<
    PersonalizedDevotionalAttributes,
    PersonalizedDevotionalCreationAttributes
  >
  implements PersonalizedDevotionalAttributes
{
  public id!: number;
  public userId!: string;
  public date!: string;
  public title!: string;
  public content!: string;
  public anchor_verse!: string;
  public daily_theme!: string;
  public action_step!: string;
  public reflection_question!: string;
  public user_preferences!: any;
  public generation_timestamp!: Date;
  // Video metadata fields
  public video_id?: string;
  public video_title?: string;
  public video_url?: string;
  public video_thumbnail?: string;
  public video_channel_title?: string;
  public video_description?: string;
  public video_meta?: any;
  public createdAt!: Date;
  public updatedAt!: Date;
}

PersonalizedDevotional.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
      field: "user_id",
    },
    date: {
      type: DataTypes.DATEONLY, // YYYY-MM-DD format
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    anchor_verse: {
      type: DataTypes.STRING,
      allowNull: false,
      field: "anchor_verse",
    },
    daily_theme: {
      type: DataTypes.STRING,
      allowNull: false,
      field: "daily_theme",
    },
    action_step: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: "action_step",
    },
    reflection_question: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: "reflection_question",
    },
    user_preferences: {
      type: DataTypes.JSONB,
      allowNull: true,
      field: "user_preferences",
    },
    generation_timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "generation_timestamp",
    },
    // Video metadata fields
    video_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "video_id",
    },
    video_title: {
      type: DataTypes.STRING(1000),
      allowNull: true,
      field: "video_title",
    },
    video_url: {
      type: DataTypes.STRING(1000),
      allowNull: true,
      field: "video_url",
    },
    video_thumbnail: {
      type: DataTypes.STRING(1000),
      allowNull: true,
      field: "video_thumbnail",
    },
    video_channel_title: {
      type: DataTypes.STRING(500),
      allowNull: true,
      field: "video_channel_title",
    },
    video_description: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "video_description",
    },
    video_meta: {
      type: DataTypes.JSONB,
      allowNull: true,
      field: "video_meta",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "created_at",
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "updated_at",
    },
  },
  {
    sequelize,
    tableName: "personalized_devotionals",
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ["user_id", "date"],
        name: "unique_user_date_devotional",
      },
      {
        fields: ["user_id"],
        name: "idx_personalized_devotionals_user_id",
      },
      {
        fields: ["date"],
        name: "idx_personalized_devotionals_date",
      },
    ],
  }
);

export default PersonalizedDevotional;
export {
  PersonalizedDevotionalAttributes,
  PersonalizedDevotionalCreationAttributes,
};
