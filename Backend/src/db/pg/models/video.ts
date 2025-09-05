import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface VideoAttributes {
  id: number;
  s3_key: string;
  filename?: string;
  content_type?: string;
  width?: number;
  height?: number;
  duration_seconds?: number;
  file_size_bytes?: number;
  active: boolean;
  last_used_at?: Date;
  usage_count: number;
  tags?: string[];
  metadata?: any; // JSON object for additional metadata
  created_at: Date;
  updated_at: Date;
}

interface VideoCreationAttributes
  extends Optional<
    VideoAttributes,
    "id" | "created_at" | "updated_at" | "usage_count" | "active"
  > {}

class Video
  extends Model<VideoAttributes, VideoCreationAttributes>
  implements VideoAttributes
{
  public id!: number;
  public s3_key!: string;
  public filename?: string;
  public content_type?: string;
  public width?: number;
  public height?: number;
  public duration_seconds?: number;
  public file_size_bytes?: number;
  public active!: boolean;
  public last_used_at?: Date;
  public usage_count!: number;
  public tags?: string[];
  public metadata?: any;
  public created_at!: Date;
  public updated_at!: Date;
}

Video.init(
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    s3_key: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true,
    },
    filename: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    content_type: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: "video/mp4",
    },
    width: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    height: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    duration_seconds: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    file_size_bytes: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    last_used_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    usage_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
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
    tableName: "videos",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    indexes: [
      {
        fields: ["last_used_at"],
      },
      {
        fields: ["active", "last_used_at"],
      },
      {
        fields: ["active", "usage_count"],
      },
      {
        fields: ["s3_key"],
        unique: true,
      },
    ],
  }
);

export { Video, VideoAttributes, VideoCreationAttributes };
