const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create trigger function for updated_at
      await queryInterface.sequelize.query(
        `
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
          NEW.updated_at = CURRENT_TIMESTAMP;
          RETURN NEW;
        END;
        $$ language 'plpgsql';
      `,
        { transaction }
      );

      // Create users table with snake_case columns
      await queryInterface.createTable(
        "users",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          firebase_uid: {
            type: DataTypes.STRING(128),
            allowNull: false,
            unique: true,
          },
          email: {
            type: DataTypes.STRING(255),
            allowNull: true, // Made nullable based on your error fix
            unique: true,
          },
          name: {
            type: DataTypes.STRING(255),
            allowNull: false,
          },
          theme_preference: {
            type: DataTypes.STRING(10),
            allowNull: false,
            defaultValue: "auto",
          },
          notifications_enabled: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true,
          },
          verified: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          preferences: {
            type: DataTypes.JSONB,
            allowNull: true,
          },
          prayers: {
            type: DataTypes.JSONB,
            allowNull: true,
          },
          study_groups: {
            type: DataTypes.JSONB,
            allowNull: true,
          },
          created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
          updated_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
          },
        },
        { transaction }
      );

      // Create indexes (use raw SQL with IF NOT EXISTS for idempotency)
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);`,
        { transaction }
      );

      // Create trigger for updated_at
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS update_users_updated_at ON users;
        CREATE TRIGGER update_users_updated_at
          BEFORE UPDATE ON users
          FOR EACH ROW
          EXECUTE FUNCTION update_updated_at_column();
      `,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Users table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Users table migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop trigger
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS update_users_updated_at ON users;
      `,
        { transaction }
      );

      // Drop indexes
      await queryInterface.removeIndex("users", "idx_users_email", {
        transaction,
      });
      await queryInterface.removeIndex("users", "idx_users_firebase_uid", {
        transaction,
      });

      // Drop table
      await queryInterface.dropTable("users", { transaction });

      // Drop trigger function
      await queryInterface.sequelize.query(
        `
        DROP FUNCTION IF EXISTS update_updated_at_column();
      `,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Users table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Users table rollback failed:", error);
      throw error;
    }
  },
};
