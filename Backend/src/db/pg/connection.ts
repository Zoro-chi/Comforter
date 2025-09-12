// import { Sequelize } from 'sequelize';
// import dotenv from 'dotenv';

// // Load environment variables from .env file
// dotenv.config();

// const sqlUri: string = process.env.SQL_URI!
// const sequelize = new Sequelize(sqlUri, {
//   dialect: 'postgres',
//   logging: false,
// });

// const connectToSQLDB = async () => {
//   try {
//     await sequelize.authenticate();
//     console.log('PostgreSQL database connected');
//   } catch (error) {
//     console.error('PostgreSQL database connection error:', error);
//     process.exit(1);
//   }
// };

// export { sequelize, connectToSQLDB };

import { Sequelize } from "sequelize";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const sqlUri = process.env.DATABASE_URL || process.env.SQL_URI;
if (!sqlUri) {
  console.error("No DATABASE_URL or SQL_URI configured.");
  process.exit(1);
}

// Detect if we should enable SSL (Railway requires ssl; also supports sslmode in connection string)
const enableSsl =
  process.env.DB_SSL === "true" || /\bsslmode=require\b/i.test(String(sqlUri));

const sequelize = new Sequelize(sqlUri, {
  dialect: "postgres",
  logging: false,
  dialectOptions: enableSsl
    ? {
        ssl: {
          require: true,
          // Railway / managed Postgres may use self-signed certs; disable strict verification
          rejectUnauthorized: false,
        },
      }
    : undefined,
});

const connectToSQLDB = async () => {
  try {
    await sequelize.authenticate();
    console.log("PostgreSQL database connected");
  } catch (error) {
    console.error("PostgreSQL database connection error:", error);
    process.exit(1);
  }
};

export { sequelize, connectToSQLDB };
