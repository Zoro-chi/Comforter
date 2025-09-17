const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create images table
      await queryInterface.createTable(
        "images",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          s3_key: {
            type: DataTypes.STRING(512),
            allowNull: false,
            unique: true,
          },
          filename: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
          width: {
            type: DataTypes.INTEGER,
            allowNull: true,
          },
          height: {
            type: DataTypes.INTEGER,
            allowNull: true,
          },
          file_size_bytes: {
            type: DataTypes.BIGINT,
            allowNull: true,
          },
          content_type: {
            type: DataTypes.STRING(100),
            allowNull: true,
          },
          metadata: {
            type: DataTypes.JSONB,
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

      // Create indexes (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_images_s3_key ON images(s3_key);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_images_active ON images(active);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_images_last_used_at ON images(last_used_at);`,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Images table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Images table migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop indexes
      await queryInterface.removeIndex("images", "idx_images_last_used_at", {
        transaction,
      });
      await queryInterface.removeIndex("images", "idx_images_active", {
        transaction,
      });
      await queryInterface.removeIndex("images", "idx_images_s3_key", {
        transaction,
      });

      // Drop table
      await queryInterface.dropTable("images", { transaction });

      await transaction.commit();
      console.log("✅ Images table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Images table rollback failed:", error);
      throw error;
    }
  },
};
