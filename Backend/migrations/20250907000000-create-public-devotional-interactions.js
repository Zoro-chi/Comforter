const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create public_devotional_likes table
      await queryInterface.createTable(
        "public_devotional_likes",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          devotional_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
              model: "public_devotionals",
              key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
          },
          user_id: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
        },
        { transaction }
      );

      // Create unique constraint for devotional_id + user_id
      await queryInterface.addConstraint("public_devotional_likes", {
        fields: ["devotional_id", "user_id"],
        type: "unique",
        name: "unique_devotional_user_like",
        transaction,
      });

      // Create indexes for likes table (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotional_likes_devotional ON public_devotional_likes(devotional_id);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotional_likes_user ON public_devotional_likes(user_id);`,
        { transaction }
      );

      // Create public_devotional_comments table
      await queryInterface.createTable(
        "public_devotional_comments",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          devotional_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
              model: "public_devotionals",
              key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
          },
          user_id: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          display_name: {
            type: DataTypes.STRING(255),
            allowNull: false,
          },
          content: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
        },
        { transaction }
      );

      // Create indexes for comments table (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotional_comments_devotional ON public_devotional_comments(devotional_id);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_public_devotional_comments_created_at ON public_devotional_comments(created_at);`,
        { transaction }
      );

      await transaction.commit();
      console.log(
        "✅ Public devotional interactions tables created successfully"
      );
    } catch (error) {
      await transaction.rollback();
      console.error(
        "❌ Public devotional interactions tables migration failed:",
        error
      );
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop comments table indexes
      await queryInterface.removeIndex(
        "public_devotional_comments",
        "idx_public_devotional_comments_created_at",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotional_comments",
        "idx_public_devotional_comments_devotional",
        { transaction }
      );

      // Drop likes table indexes
      await queryInterface.removeIndex(
        "public_devotional_likes",
        "idx_public_devotional_likes_user",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotional_likes",
        "idx_public_devotional_likes_devotional",
        { transaction }
      );
      await queryInterface.removeConstraint(
        "public_devotional_likes",
        "unique_devotional_user_like",
        { transaction }
      );

      // Drop tables
      await queryInterface.dropTable("public_devotional_comments", {
        transaction,
      });
      await queryInterface.dropTable("public_devotional_likes", {
        transaction,
      });

      await transaction.commit();
      console.log(
        "✅ Public devotional interactions tables dropped successfully"
      );
    } catch (error) {
      await transaction.rollback();
      console.error(
        "❌ Public devotional interactions tables rollback failed:",
        error
      );
      throw error;
    }
  },
};
