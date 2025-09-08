import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";

interface ImageAttributes {
  id: number;
  s3_key: string;
  filename?: string;
  width?: number;
  height?: number;
  file_size_bytes?: number;
  content_type?: string;
  metadata?: any;
  active: boolean;
  last_used_at?: Date;
  created_at: Date;
  updated_at: Date;
}

interface ImageCreationAttributes
  extends Optional<ImageAttributes, "id" | "created_at" | "updated_at"> {}

export class Image
  extends Model<ImageAttributes, ImageCreationAttributes>
  implements ImageAttributes
{
  public id!: number;
  public s3_key!: string;
  public filename?: string;
  public width?: number;
  public height?: number;
  public file_size_bytes?: number;
  public content_type?: string;
  public metadata?: any;
  public active!: boolean;
  public last_used_at?: Date;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Image.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    s3_key: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: "S3 object key for the image file",
    },
    filename: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Original filename of the image",
    },
    width: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "Image width in pixels",
    },
    height: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "Image height in pixels",
    },
    file_size_bytes: {
      type: DataTypes.BIGINT,
      allowNull: true,
      comment: "File size in bytes",
    },
    content_type: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "MIME type of the image file",
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: "Additional metadata about the image",
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: "Whether this image is available for use",
    },
    last_used_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "Timestamp when this image was last selected for use",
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
    tableName: "images",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    indexes: [
      {
        fields: ["s3_key"],
        unique: true,
      },
      {
        fields: ["active"],
      },
      {
        fields: ["last_used_at"],
      },
    ],
  }
);
