import { createUser, findUserByEmail, verifyUserByEmail } from '../repository/user';
import { UserDTO } from '../dto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

export const registerUser = async (userData: UserDTO) => {
  const existingUser = await findUserByEmail(userData.email);
  if (existingUser) {
    throw new Error('User already exists');
  }

  const hashedPassword = await bcrypt.hash(userData.password, 10);
  const user = await createUser({ 
    ...userData, 
    password: hashedPassword,
    verified: false, // Set verified to false by default 
    createdAt: new Date().toISOString() 
  });
  return { status: 201, data: user };
};

export const verifyUser = async (verificationData: { email: string, code: string }) => {
  const user = await verifyUserByEmail(verificationData.email, verificationData.code);
  if (!user) {
    throw new Error('Invalid verification code');
  }
  return { status: 200, data: user };
};

export const loginUser = async (loginData: UserDTO) => {
  const user = await findUserByEmail(loginData.email);
  if (!user) {
    throw new Error('User not found');
  }

  const isPasswordValid = await bcrypt.compare(loginData.password, user.password);
  if (!isPasswordValid) {
    throw new Error('Invalid credentials');
  }
  const JWT_SECRET = process.env.JWT_SECRET!

  const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '5h' });
  return { status: 200, data: { user, token } };
};

