const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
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
      ];

      // Add columns one by one without transaction to avoid timeout
      for (const column of columnsToAdd) {
        if (!tableDescription[column.name]) {
          console.log(`Adding column: ${column.name}`);
          await queryInterface.addColumn(
            "personalized_devotionals",
            column.name,
            column.definition
          );
          console.log(`✅ Column ${column.name} added successfully`);
        } else {
          console.log(`Column ${column.name} already exists, skipping...`);
        }
      }

      // Handle the boolean column separately with explicit SQL
      if (!tableDescription["has_video"]) {
        console.log("Adding column: has_video");
        await queryInterface.sequelize.query(`
          ALTER TABLE "personalized_devotionals" 
          ADD COLUMN "has_video" BOOLEAN DEFAULT FALSE;
        `);

        // Update existing rows to have has_video = false if null
        await queryInterface.sequelize.query(`
          UPDATE "personalized_devotionals" 
          SET "has_video" = FALSE 
          WHERE "has_video" IS NULL;
        `);

        // Make the column NOT NULL after setting defaults
        await queryInterface.sequelize.query(`
          ALTER TABLE "personalized_devotionals" 
          ALTER COLUMN "has_video" SET NOT NULL;
        `);

        console.log(`✅ Column has_video added successfully`);
      } else {
        console.log(`Column has_video already exists, skipping...`);
      }

      // Check if index already exists before creating it
      try {
        const indexes = await queryInterface.showIndex(
          "personalized_devotionals"
        );
        const videoIdIndexExists = indexes.some(
          (index) => index.name === "idx_personalized_devotionals_video_id"
        );

        if (!videoIdIndexExists && tableDescription["video_id"]) {
          console.log("Creating video_id index...");
          await queryInterface.addIndex(
            "personalized_devotionals",
            ["video_id"],
            {
              name: "idx_personalized_devotionals_video_id",
            }
          );
          console.log("✅ Index created successfully");
        } else if (videoIdIndexExists) {
          console.log(
            "Index idx_personalized_devotionals_video_id already exists, skipping..."
          );
        }
      } catch (indexError) {
        console.log(
          "Index creation skipped (column may not exist yet):",
          indexError.message
        );
      }

      console.log("✅ YouTube fields migration completed successfully");
    } catch (error) {
      console.error("❌ YouTube fields migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    try {
      // Check if index exists before removing
      try {
        const indexes = await queryInterface.showIndex(
          "personalized_devotionals"
        );
        const videoIdIndexExists = indexes.some(
          (index) => index.name === "idx_personalized_devotionals_video_id"
        );

        if (videoIdIndexExists) {
          await queryInterface.removeIndex(
            "personalized_devotionals",
            "idx_personalized_devotionals_video_id"
          );
          console.log("✅ Index removed successfully");
        }
      } catch (indexError) {
        console.log("Index removal skipped:", indexError.message);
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
          console.log(`Removing column: ${columnName}`);
          await queryInterface.removeColumn(
            "personalized_devotionals",
            columnName
          );
          console.log(`✅ Column ${columnName} removed successfully`);
        } else {
          console.log(`Column ${columnName} does not exist, skipping...`);
        }
      }

      console.log(
        "✅ YouTube fields removed from personalized_devotionals table successfully"
      );
    } catch (error) {
      console.error("❌ YouTube fields rollback failed:", error);
      throw error;
    }
  },
};
