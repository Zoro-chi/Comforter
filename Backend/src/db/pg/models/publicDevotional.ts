import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface PublicDevotionalAttributes {
  id: number;
  date: string; // YYYY-MM-DD format (unique)
  title: string;
  devotional_text: string;
  anchor_verse?: string;
  daily_theme?: string;
  opening_prayer?: string;
  closing_prayer?: string;
  reflection_questions?: any; // JSON array
  action_step?: string;
  scripture_references?: any; // JSON array
  prayer_points?: any; // JSON array
  next_suggested_reading?: any; // JSON array
  // Video metadata fields
  video_id?: string;
  video_title?: string;
  video_url?: string;
  video_thumbnail?: string;
  video_channel_title?: string;
  video_channel_thumbnail?: string;
  video_description?: string;
  video_meta?: any; // JSON object for additional video metadata
  video_s3_key?: string; // S3 key for background video
  // Special day info
  special_day?: string;
  theme?: string;
  estimated_reading_time?: number;
  generation_timestamp?: Date;
  created_at: Date;
  updated_at: Date;
}

interface PublicDevotionalCreationAttributes
  extends Optional<
    PublicDevotionalAttributes,
    "id" | "created_at" | "updated_at"
  > {}

class PublicDevotional
  extends Model<PublicDevotionalAttributes, PublicDevotionalCreationAttributes>
  implements PublicDevotionalAttributes
{
  public id!: number;
  public date!: string;
  public title!: string;
  public devotional_text!: string;
  public anchor_verse?: string;
  public daily_theme?: string;
  public opening_prayer?: string;
  public closing_prayer?: string;
  public reflection_questions?: any;
  public action_step?: string;
  public scripture_references?: any;
  public prayer_points?: any;
  public next_suggested_reading?: any;

  // Video metadata
  public video_id?: string;
  public video_title?: string;
  public video_url?: string;
  public video_thumbnail?: string;
  public video_channel_title?: string;
  public video_channel_thumbnail?: string;
  public video_description?: string;
  public video_meta?: any;
  public video_s3_key?: string;

  // Special day info
  public special_day?: string;
  public theme?: string;
  public estimated_reading_time?: number;
  public generation_timestamp?: Date;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

PublicDevotional.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    date: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isDate: true,
      },
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    devotional_text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    anchor_verse: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    daily_theme: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    opening_prayer: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    closing_prayer: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reflection_questions: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
    },
    action_step: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    scripture_references: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
    },
    prayer_points: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
    },
    next_suggested_reading: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
    },
    // Video metadata fields
    video_id: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    video_title: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    video_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    video_thumbnail: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    video_channel_title: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    video_channel_thumbnail: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    video_description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    video_meta: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    video_s3_key: {
      type: DataTypes.TEXT,
      allowNull: true,
      references: {
        model: "videos",
        key: "s3_key",
      },
    },
    // Special day info
    special_day: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    theme: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    estimated_reading_time: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 5,
    },
    generation_timestamp: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: DataTypes.NOW,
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
    modelName: "PublicDevotional",
    tableName: "public_devotionals",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    indexes: [
      {
        fields: ["date"],
        unique: true,
      },
      {
        fields: ["generation_timestamp"],
      },
    ],
  }
);

export default PublicDevotional;
