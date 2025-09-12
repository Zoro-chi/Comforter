require("dotenv").config();

const sqlUri = process.env.DATABASE_URL || process.env.SQL_URI;

if (!sqlUri) {
  throw new Error("No DATABASE_URL or SQL_URI configured.");
}

// Detect if we should enable SSL
const enableSsl =
  process.env.DB_SSL === "true" || /\bsslmode=require\b/i.test(String(sqlUri));

const config = {
  development: {
    url: sqlUri,
    dialect: "postgres",
    dialectOptions: enableSsl
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : undefined,
  },
  test: {
    url: sqlUri,
    dialect: "postgres",
    dialectOptions: enableSsl
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : undefined,
  },
  production: {
    url: sqlUri,
    dialect: "postgres",
    dialectOptions: enableSsl
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : undefined,
  },
};

module.exports = config;
