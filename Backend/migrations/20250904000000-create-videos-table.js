const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create videos table
      await queryInterface.createTable(
        "videos",
        {
          id: {
            type: DataTypes.BIGINT,
            primaryKey: true,
            autoIncrement: true,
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
            defaultValue: Sequelize.literal("NOW()"),
          },
          updated_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("NOW()"),
          },
        },
        { transaction }
      );

      // Create indexes
      await queryInterface.addIndex("videos", ["s3_key"], {
        name: "idx_videos_s3_key",
        unique: true,
        transaction,
      });

      await queryInterface.addIndex("videos", ["active"], {
        name: "idx_videos_active",
        transaction,
      });

      await queryInterface.addIndex("videos", ["last_used_at"], {
        name: "idx_videos_last_used_at",
        transaction,
      });

      await queryInterface.addIndex("videos", ["usage_count"], {
        name: "idx_videos_usage_count",
        transaction,
      });

      await queryInterface.addIndex("videos", ["tags"], {
        name: "idx_videos_tags",
        using: "GIN",
        transaction,
      });

      await transaction.commit();
      console.log("✅ Videos table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Videos table migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop indexes
      await queryInterface.removeIndex("videos", "idx_videos_tags", {
        transaction,
      });
      await queryInterface.removeIndex("videos", "idx_videos_usage_count", {
        transaction,
      });
      await queryInterface.removeIndex("videos", "idx_videos_last_used_at", {
        transaction,
      });
      await queryInterface.removeIndex("videos", "idx_videos_active", {
        transaction,
      });
      await queryInterface.removeIndex("videos", "idx_videos_s3_key", {
        transaction,
      });

      // Drop table
      await queryInterface.dropTable("videos", { transaction });

      await transaction.commit();
      console.log("✅ Videos table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Videos table rollback failed:", error);
      throw error;
    }
  },
};
