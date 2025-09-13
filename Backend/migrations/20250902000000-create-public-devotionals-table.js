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
            type: DataTypes.BIGINT,
            primaryKey: true,
            autoIncrement: true,
          },
          title: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          content: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          verse_reference: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          verse_text: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          translation: {
            type: DataTypes.TEXT,
            allowNull: false,
            defaultValue: "NIV",
          },
          author: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          tags: {
            type: DataTypes.ARRAY(DataTypes.TEXT),
            allowNull: true,
          },
          featured_date: {
            type: DataTypes.DATE,
            allowNull: true,
          },
          is_featured: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          is_active: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true,
          },
          view_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          like_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          share_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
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
      await queryInterface.addIndex("public_devotionals", ["featured_date"], {
        name: "idx_public_devotionals_featured_date",
        transaction,
      });

      await queryInterface.addIndex("public_devotionals", ["is_featured"], {
        name: "idx_public_devotionals_is_featured",
        transaction,
      });

      await queryInterface.addIndex("public_devotionals", ["is_active"], {
        name: "idx_public_devotionals_is_active",
        transaction,
      });

      await queryInterface.addIndex("public_devotionals", ["translation"], {
        name: "idx_public_devotionals_translation",
        transaction,
      });

      await queryInterface.addIndex("public_devotionals", ["tags"], {
        name: "idx_public_devotionals_tags",
        using: "GIN",
        transaction,
      });

      await queryInterface.addIndex("public_devotionals", ["view_count"], {
        name: "idx_public_devotionals_view_count",
        transaction,
      });

      await queryInterface.addIndex("public_devotionals", ["created_at"], {
        name: "idx_public_devotionals_created_at",
        transaction,
      });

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
      // Drop indexes
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_created_at",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_view_count",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_tags",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_translation",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_is_active",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_is_featured",
        { transaction }
      );
      await queryInterface.removeIndex(
        "public_devotionals",
        "idx_public_devotionals_featured_date",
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
