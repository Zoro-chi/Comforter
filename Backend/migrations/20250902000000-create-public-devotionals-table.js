const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create public_devotionals table
      await queryInterface.createTable(
        "public_devotionals",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          date: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            unique: true,
          },
          title: {
            type: DataTypes.STRING(255),
            allowNull: false,
          },
          devotional_text: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          anchor_verse: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          daily_theme: {
            type: DataTypes.STRING(255),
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
            type: DataTypes.JSONB,
            allowNull: true,
            defaultValue: "[]",
          },
          action_step: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          scripture_references: {
            type: DataTypes.JSONB,
            allowNull: true,
            defaultValue: "[]",
          },
          prayer_points: {
            type: DataTypes.JSONB,
            allowNull: true,
            defaultValue: "[]",
          },
          next_suggested_reading: {
            type: DataTypes.JSONB,
            allowNull: true,
            defaultValue: "[]",
          },
          special_day: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
          theme: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
          estimated_reading_time: {
            type: DataTypes.INTEGER,
            allowNull: true,
            defaultValue: 5,
          },
          video_id: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
          video_title: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
          video_url: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          video_thumbnail: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          video_channel_title: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
          video_channel_thumbnail: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          video_description: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          video_meta: {
            type: DataTypes.JSONB,
            allowNull: true,
          },
          generation_timestamp: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
          updated_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
        },
        { transaction }
      );

      // Create indexes to match original SQL (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotionals_date ON public_devotionals(date);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotionals_special_day ON public_devotionals(special_day);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotionals_theme ON public_devotionals(theme);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotionals_created_at ON public_devotionals(created_at);`,
        { transaction }
      );

      // Create updated_at trigger function and trigger
      await queryInterface.sequelize.query(
        `
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
        END;
        $$ language 'plpgsql';
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS update_public_devotionals_updated_at ON public_devotionals;
        CREATE TRIGGER update_public_devotionals_updated_at
            BEFORE UPDATE ON public_devotionals
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
      `,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Public devotionals table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Public devotionals table migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop trigger
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS update_public_devotionals_updated_at ON public_devotionals;
      `,
        { transaction }
      );

      // Drop indexes
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_created_at",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_theme",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_special_day",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_date",
        { transaction }
      );

      // Drop table
      await queryInterface.dropTable("public_devotionals", { transaction });

      await transaction.commit();
      console.log("✅ Public devotionals table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Public devotionals table rollback failed:", error);
      throw error;
    }
  },
};
