import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

const mongoUri: string = process.env.MONGODB_URI || 'mongodb://localhost:27017/comforter';

// Optional: Set mongoose configuration options if needed (e.g., strictQuery)
// mongoose.set('strictQuery', false);

const connectToMongoDB = async (): Promise<void> => {
  try {
    // Mongoose 6+ no longer requires useNewUrlParser and useUnifiedTopology options.
    await mongoose.connect(mongoUri);
    console.log(`MongoDB connected to ${mongoose.connection.host}`);
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

export default connectToMongoDB;
