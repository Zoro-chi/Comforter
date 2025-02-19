import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

const sqlUri: string = process.env.SQL_URI || 'postgres://user:password@localhost:5432/comforter';

const sequelize = new Sequelize(sqlUri, {
  dialect: 'postgres',
  logging: false,
});

const connectToSQLDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL database connected');
  } catch (error) {
    console.error('PostgreSQL database connection error:', error);
    process.exit(1);
  }
};

export { sequelize, connectToSQLDB };