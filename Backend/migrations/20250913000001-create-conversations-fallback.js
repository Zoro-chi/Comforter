const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create conversations table for persistent chat history when Redis is unavailable
      await queryInterface.createTable(
        "conversations",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          conversation_key: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,
          },
          user_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
          },
          messages: {
            type: DataTypes.JSONB,
            allowNull: false,
            defaultValue: "[]",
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
          expires_at: {
            type: DataTypes.DATE,
            allowNull: true,
          },
        },
        { transaction }
      );

      // Create indexes (idempotent)
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_conversations_key ON conversations(conversation_key);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);`,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_conversations_expires_at ON conversations(expires_at);`,
        { transaction }
      );

      // Create cleanup function for expired conversations
      await queryInterface.sequelize.query(
        `
        CREATE OR REPLACE FUNCTION cleanup_expired_conversations()
        RETURNS TRIGGER AS $$
        BEGIN
          DELETE FROM conversations WHERE expires_at IS NOT NULL AND expires_at < now();
          RETURN NEW;
        END;
        $$ language 'plpgsql';
      `,
        { transaction }
      );

      // Create trigger for auto-cleanup (ensure clean creation)
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS trigger_cleanup_expired_conversations ON conversations;
        CREATE TRIGGER trigger_cleanup_expired_conversations
          AFTER INSERT OR UPDATE ON conversations
          FOR EACH STATEMENT
          EXECUTE FUNCTION cleanup_expired_conversations();
      `,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Conversations fallback table created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Conversations fallback table creation failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop trigger
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS trigger_cleanup_expired_conversations ON conversations;
      `,
        { transaction }
      );

      // Drop function
      await queryInterface.sequelize.query(
        `
        DROP FUNCTION IF EXISTS cleanup_expired_conversations();
      `,
        { transaction }
      );

      // Drop indexes
      await queryInterface.removeIndex(
        "conversations",
        "idx_conversations_expires_at",
        { transaction }
      );
      await queryInterface.removeIndex(
        "conversations",
        "idx_conversations_user_id",
        { transaction }
      );
      await queryInterface.removeIndex(
        "conversations",
        "idx_conversations_key",
        { transaction }
      );

      // Drop table
      await queryInterface.dropTable("conversations", { transaction });

      await transaction.commit();
      console.log("✅ Conversations fallback table dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ Conversations fallback table rollback failed:", error);
      throw error;
    }
  },
};
