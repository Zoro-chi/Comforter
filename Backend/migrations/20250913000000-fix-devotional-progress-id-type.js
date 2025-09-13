const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // First, clear any existing data since UUID values can't be converted to meaningful integers
      await queryInterface.sequelize.query("DELETE FROM devotional_progress;", {
        transaction,
      });
      console.log(
        "🗑️ Cleared existing devotional_progress data (UUID values incompatible)"
      );

      // Drop and recreate the column with INTEGER type
      await queryInterface.removeColumn(
        "devotional_progress",
        "devotional_id",
        { transaction }
      );
      await queryInterface.addColumn(
        "devotional_progress",
        "devotional_id",
        {
          type: DataTypes.INTEGER,
          allowNull: false,
        },
        { transaction }
      );

      // Recreate the unique constraint
      await queryInterface.addConstraint("devotional_progress", {
        fields: ["user_id", "devotional_id"],
        type: "unique",
        name: "unique_user_devotional",
        transaction,
      });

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
      // Clear existing data and revert devotional_id back to UUID
      await queryInterface.sequelize.query("DELETE FROM devotional_progress;", {
        transaction,
      });

      // Remove constraint first
      await queryInterface.removeConstraint(
        "devotional_progress",
        "unique_user_devotional",
        { transaction }
      );

      // Drop and recreate column with UUID type
      await queryInterface.removeColumn(
        "devotional_progress",
        "devotional_id",
        { transaction }
      );
      await queryInterface.addColumn(
        "devotional_progress",
        "devotional_id",
        {
          type: DataTypes.UUID,
          allowNull: false,
        },
        { transaction }
      );

      // Recreate unique constraint
      await queryInterface.addConstraint("devotional_progress", {
        fields: ["user_id", "devotional_id"],
        type: "unique",
        name: "unique_user_devotional",
        transaction,
      });

      await transaction.commit();
      console.log("✅ Devotional progress devotional_id reverted to UUID");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Devotional progress ID type revert failed:", error);
      throw error;
    }
  },
};
