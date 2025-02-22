import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import connectToMongoDB from './db/mongoose/connection';
import { connectToSQLDB, sequelize } from './db/pg/connection';

import authRouter from './routes/authRoute';
import userRouter from './routes/userRoute';
import scriptureRouter from './routes/scriptureRoute';
import devotionalRouter from './routes/devotionalRoute';
import studyGroupRouter from './routes/studyGroupRoute';
import prayerRequestRouter from './routes/prayerRequestRoute';
import bibleRouter from './routes/bibleRoute';

import { HandleErrorWithLogger, HandleUnCaughtException } from './utils/error/handler';
import { httpLogger } from './utils/logger';


// Load environment variables from .env file
dotenv.config();

// Create an instance of Express
const app: Application = express();

// Middleware
app.use(cors());
app.use(express.json());

// // Connect to MongoDB
// connectToMongoDB();

// Connect to SQL Database
connectToSQLDB().then(() => {
  // Sync models with database
  sequelize.sync({ force: false }).then(() => {
    console.log('Database & tables created!');
  });
});

// Use routes
app.use('/api/auth', authRouter);
app.use('/api/user', userRouter);
app.use('/api/scripture', scriptureRouter);
app.use('/api/devotional', devotionalRouter);
app.use('/api/study-group', studyGroupRouter);
app.use('/api/prayer-request', prayerRequestRouter);
app.use('/api/bible', bibleRouter);

// Define a simple route
app.get('/', (req: Request, res: Response) => {
  res.send('Welcome to the Comforter Backend Service');
});

// Error handling middleware
app.use(HandleErrorWithLogger);

// Handle uncaught exceptions
process.on('uncaughtException', HandleUnCaughtException);

// Start the server
const port: number = parseInt(process.env.PORT! || '3000');
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});