const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create personalized_devotionals table
      await queryInterface.createTable(
        "personalized_devotionals",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          user_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
          },
          date: {
            type: DataTypes.DATEONLY,
            allowNull: false,
          },
          title: {
            type: DataTypes.STRING(500),
            allowNull: false,
          },
          content: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          anchor_verse: {
            type: DataTypes.STRING(500),
            allowNull: false,
          },
          daily_theme: {
            type: DataTypes.STRING(500),
            allowNull: false,
          },
          action_step: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          reflection_question: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          user_preferences: {
            type: DataTypes.JSONB,
            allowNull: true,
          },
          generation_timestamp: {
            type: DataTypes.DATE,
            allowNull: false,
          },
          video_s3_key: {
            type: DataTypes.TEXT,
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

      // Create indexes using IF NOT EXISTS to handle partial migrations
      await queryInterface.sequelize.query(
        `
        CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_user_id 
        ON personalized_devotionals(user_id);
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_date 
        ON personalized_devotionals(date);
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        CREATE UNIQUE INDEX IF NOT EXISTS unique_user_date_devotional 
        ON personalized_devotionals(user_id, date);
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        CREATE INDEX IF NOT EXISTS idx_personalized_devotionals_generation_timestamp 
        ON personalized_devotionals(generation_timestamp);
      `,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Personalized devotionals table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error(
        "❌ Personalized devotionals table migration failed:",
        error
      );
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop indexes using IF EXISTS for safer cleanup
      await queryInterface.sequelize.query(
        `
        DROP INDEX IF EXISTS idx_personalized_devotionals_generation_timestamp;
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        DROP INDEX IF EXISTS unique_user_date_devotional;
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        DROP INDEX IF EXISTS idx_personalized_devotionals_date;
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        DROP INDEX IF EXISTS idx_personalized_devotionals_user_id;
      `,
        { transaction }
      );

      // Drop table
      await queryInterface.dropTable("personalized_devotionals", {
        transaction,
      });

      await transaction.commit();
      console.log("✅ Personalized devotionals table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error(
        "❌ Personalized devotionals table rollback failed:",
        error
      );
      throw error;
    }
  },
};
