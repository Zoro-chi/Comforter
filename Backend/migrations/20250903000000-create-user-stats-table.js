const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create user_stats table to match SQL
      await queryInterface.createTable(
        "user_stats",
        {
          user_id: {
            type: DataTypes.BIGINT,
            primaryKey: true,
            references: {
              model: "users",
              key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
          },
          streak_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          streak_start_date: {
            type: DataTypes.DATEONLY,
            allowNull: true,
          },
          last_active_date: {
            type: DataTypes.DATEONLY,
            allowNull: true,
          },
          longest_streak: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          total_devotionals_completed: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          total_prayers: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("now()"),
          },
          updated_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("now()"),
          },
        },
        { transaction }
      );

      // Create user_activity table
      await queryInterface.createTable(
        "user_activity",
        {
          id: {
            type: DataTypes.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal("gen_random_uuid()"),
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
          activity_date: {
            type: DataTypes.DATEONLY,
            allowNull: false,
          },
          activity_type: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          metadata: {
            type: DataTypes.JSONB,
            allowNull: false,
            defaultValue: "{}",
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("now()"),
          },
        },
        { transaction }
      );

      // Create unique constraint for user_activity
      await queryInterface.addConstraint("user_activity", {
        fields: ["user_id", "activity_date", "activity_type"],
        type: "unique",
        name: "unique_user_activity_date_type",
        transaction,
      });

      // Create devotional_progress table
      await queryInterface.createTable(
        "devotional_progress",
        {
          id: {
            type: DataTypes.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal("gen_random_uuid()"),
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
          devotional_id: {
            type: DataTypes.UUID,
            allowNull: false,
          },
          completed: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          completed_at: {
            type: DataTypes.DATE,
            allowNull: true,
          },
          reading_seconds: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("now()"),
          },
        },
        { transaction }
      );

      // Create unique constraint for devotional_progress
      await queryInterface.addConstraint("devotional_progress", {
        fields: ["user_id", "devotional_id"],
        type: "unique",
        name: "unique_user_devotional",
        transaction,
      });

      // Create indexes to match original SQL (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_user_activity_user_date ON user_activity(user_id, activity_date);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_user_activity_type ON user_activity(activity_type);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_devotional_progress_user ON devotional_progress(user_id);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_user_stats_user ON user_stats(user_id);`,
        { transaction }
      );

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
      await queryInterface.removeIndex("user_stats", "idx_user_stats_user", {
        transaction,
      });
      await queryInterface.removeIndex(
        "devotional_progress",
        "idx_devotional_progress_user",
        {
          transaction,
        }
      );
      await queryInterface.removeIndex(
        "user_activity",
        "idx_user_activity_type",
        {
          transaction,
        }
      );
      await queryInterface.removeIndex(
        "user_activity",
        "idx_user_activity_user_date",
        {
          transaction,
        }
      );

      // Drop constraints
      await queryInterface.removeConstraint(
        "devotional_progress",
        "unique_user_devotional",
        {
          transaction,
        }
      );
      await queryInterface.removeConstraint(
        "user_activity",
        "unique_user_activity_date_type",
        {
          transaction,
        }
      );

      // Drop tables
      await queryInterface.dropTable("devotional_progress", { transaction });
      await queryInterface.dropTable("user_activity", { transaction });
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
