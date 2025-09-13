const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create user_stats table
      await queryInterface.createTable(
        "user_stats",
        {
          id: {
            type: DataTypes.BIGINT,
            primaryKey: true,
            autoIncrement: true,
          },
          user_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: {
              model: "users",
              key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
          },
          prayer_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          devotional_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          scripture_search_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          chat_message_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          study_guide_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          commentary_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          total_time_minutes: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          consecutive_days: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          longest_streak: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          last_activity_date: {
            type: DataTypes.DATE,
            allowNull: true,
          },
          achievements: {
            type: DataTypes.JSONB,
            allowNull: true,
            defaultValue: "[]",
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
      await queryInterface.addIndex("user_stats", ["user_id"], {
        name: "idx_user_stats_user_id",
        unique: true,
        transaction,
      });

      await queryInterface.addIndex("user_stats", ["last_activity_date"], {
        name: "idx_user_stats_last_activity_date",
        transaction,
      });

      await queryInterface.addIndex("user_stats", ["consecutive_days"], {
        name: "idx_user_stats_consecutive_days",
        transaction,
      });

      await queryInterface.addIndex("user_stats", ["longest_streak"], {
        name: "idx_user_stats_longest_streak",
        transaction,
      });

      await transaction.commit();
      console.log("✅ User stats table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ User stats table migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop indexes
      await queryInterface.removeIndex(
        "user_stats",
        "idx_user_stats_longest_streak",
        { transaction }
      );
      await queryInterface.removeIndex(
        "user_stats",
        "idx_user_stats_consecutive_days",
        { transaction }
      );
      await queryInterface.removeIndex(
        "user_stats",
        "idx_user_stats_last_activity_date",
        { transaction }
      );
      await queryInterface.removeIndex("user_stats", "idx_user_stats_user_id", {
        transaction,
      });

      // Drop table
      await queryInterface.dropTable("user_stats", { transaction });

      await transaction.commit();
      console.log("✅ User stats table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ User stats table rollback failed:", error);
      throw error;
    }
  },
};
