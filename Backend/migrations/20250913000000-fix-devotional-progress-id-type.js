const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Change devotional_id from UUID to INTEGER to match devotional tables
      await queryInterface.changeColumn(
        "devotional_progress",
        "devotional_id",
        {
          type: DataTypes.INTEGER,
          allowNull: false,
        },
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Devotional progress devotional_id changed to INTEGER");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Devotional progress ID type change failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Revert devotional_id back to UUID
      await queryInterface.changeColumn(
        "devotional_progress",
        "devotional_id",
        {
          type: DataTypes.UUID,
          allowNull: false,
        },
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Devotional progress devotional_id reverted to UUID");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Devotional progress ID type revert failed:", error);
      throw error;
    }
  },
};
