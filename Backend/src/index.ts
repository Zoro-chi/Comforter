import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectToMongoDB from './db/mongoose/connection';
import { connectToSQLDB, sequelize } from './db/pg/connection';


// Load environment variables from .env file
dotenv.config();

// Create an instance of Express
const app: Application = express();

// Middleware
app.use(cors());
app.use(express.json());

// Connect to MongoDB
connectToMongoDB();

// Connect to SQL Database
connectToSQLDB().then(() => {
  // Sync models with database
  sequelize.sync({ force: false }).then(() => {
    console.log('Database & tables created!');
  });
});

// Define a simple route
app.get('/', (req: Request, res: Response) => {
  res.send('Welcome to the Comforter Backend Service');
});

// Error handling middleware
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack);
  res.status(500).send('Something went wrong!');
});

// Start the server
const port: number = parseInt(process.env.PORT || '3000', 10);
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});