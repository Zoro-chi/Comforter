const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Check if columns already exist before adding them
      const tableDescription = await queryInterface.describeTable(
        "personalized_devotionals"
      );

      const columnsToAdd = [
        {
          name: "video_id",
          definition: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
        },
        {
          name: "video_title",
          definition: {
            type: DataTypes.STRING(500),
            allowNull: true,
          },
        },
        {
          name: "video_url",
          definition: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
        },
        {
          name: "video_embed_url",
          definition: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
        },
        {
          name: "video_thumbnail",
          definition: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
        },
        {
          name: "video_channel",
          definition: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
        },
        {
          name: "video_description",
          definition: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
        },
        {
          name: "has_video",
          definition: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
        },
      ];

      // Add YouTube video fields to personalized_devotionals table only if they don't exist
      for (const column of columnsToAdd) {
        if (!tableDescription[column.name]) {
          console.log(`Adding column: ${column.name}`);
          await queryInterface.addColumn(
            "personalized_devotionals",
            column.name,
            column.definition,
            { transaction }
          );
        } else {
          console.log(`Column ${column.name} already exists, skipping...`);
        }
      }

      // Check if index already exists before creating it
      const indexes = await queryInterface.showIndex(
        "personalized_devotionals"
      );
      const videoIdIndexExists = indexes.some(
        (index) => index.name === "idx_personalized_devotionals_video_id"
      );

      if (!videoIdIndexExists) {
        console.log("Creating video_id index...");
        await queryInterface.addIndex(
          "personalized_devotionals",
          ["video_id"],
          {
            name: "idx_personalized_devotionals_video_id",
            transaction,
          }
        );
      } else {
        console.log(
          "Index idx_personalized_devotionals_video_id already exists, skipping..."
        );
      }

      await transaction.commit();
      console.log("✅ YouTube fields migration completed successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ YouTube fields migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Check if index exists before removing
      const indexes = await queryInterface.showIndex(
        "personalized_devotionals"
      );
      const videoIdIndexExists = indexes.some(
        (index) => index.name === "idx_personalized_devotionals_video_id"
      );

      if (videoIdIndexExists) {
        await queryInterface.removeIndex(
          "personalized_devotionals",
          "idx_personalized_devotionals_video_id",
          { transaction }
        );
      }

      // Check if columns exist before removing them
      const tableDescription = await queryInterface.describeTable(
        "personalized_devotionals"
      );

      const columnsToRemove = [
        "has_video",
        "video_description",
        "video_channel",
        "video_thumbnail",
        "video_embed_url",
        "video_url",
        "video_title",
        "video_id",
      ];

      for (const columnName of columnsToRemove) {
        if (tableDescription[columnName]) {
          await queryInterface.removeColumn(
            "personalized_devotionals",
            columnName,
            { transaction }
          );
        }
      }

      await transaction.commit();
      console.log(
        "✅ YouTube fields removed from personalized_devotionals table successfully"
      );
    } catch (error) {
      await transaction.rollback();
      console.error("❌ YouTube fields rollback failed:", error);
      throw error;
    }
  },
};
