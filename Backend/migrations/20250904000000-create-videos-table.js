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

      // Create indexes to match original SQL (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_videos_last_used_at ON videos(last_used_at);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_videos_active_last_used ON videos(active, last_used_at);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_videos_active_usage_count ON videos(active, usage_count);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_videos_s3_key ON videos(s3_key);`,
        { transaction }
      );

      // Create updated_at trigger
      await queryInterface.sequelize.query(
        `
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = now();
            RETURN NEW;
        END;
        $$ language 'plpgsql';
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS update_videos_updated_at ON videos;
        CREATE TRIGGER update_videos_updated_at BEFORE UPDATE ON videos
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `,
        { transaction }
      );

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
      // Drop trigger
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS update_videos_updated_at ON videos;
      `,
        { transaction }
      );

      // Drop indexes
      await queryInterface.removeIndex("videos", "idx_videos_s3_key", {
        transaction,
      });
      await queryInterface.removeIndex(
        "videos",
        "idx_videos_active_usage_count",
        {
          transaction,
        }
      );
      await queryInterface.removeIndex(
        "videos",
        "idx_videos_active_last_used",
        {
          transaction,
        }
      );
      await queryInterface.removeIndex("videos", "idx_videos_last_used_at", {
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
