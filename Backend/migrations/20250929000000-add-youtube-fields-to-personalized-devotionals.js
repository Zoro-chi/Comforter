const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Add YouTube video fields to personalized_devotionals table
      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_id",
        {
          type: DataTypes.STRING(255),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_title",
        {
          type: DataTypes.STRING(500),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_url",
        {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_embed_url",
        {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_thumbnail",
        {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_channel",
        {
          type: DataTypes.STRING(255),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "video_description",
        {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        "personalized_devotionals",
        "has_video",
        {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        { transaction }
      );

      // Create index for video searches
      await queryInterface.addIndex("personalized_devotionals", ["video_id"], {
        name: "idx_personalized_devotionals_video_id",
        transaction,
      });

      await transaction.commit();
      console.log(
        "✅ YouTube fields added to personalized_devotionals table successfully"
      );
    } catch (error) {
      await transaction.rollback();
      console.error("❌ YouTube fields migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Remove index
      await queryInterface.removeIndex(
        "personalized_devotionals",
        "idx_personalized_devotionals_video_id",
        { transaction }
      );

      // Remove columns
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "has_video",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_description",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_channel",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_thumbnail",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_embed_url",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_url",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_title",
        { transaction }
      );
      await queryInterface.removeColumn(
        "personalized_devotionals",
        "video_id",
        { transaction }
      );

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
