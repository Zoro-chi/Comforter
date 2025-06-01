import {
  createUser,
  findUserByEmail,
  verifyUserByEmail,
  findUserById,
  updateUser,
} from "../repository/user";
import { UserDTO } from "../dto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { generateVerificationCode } from "../utils/codeGenerator";

// Load environment variables from .env file
dotenv.config();

export const registerUser = async (userData: UserDTO) => {
  const existingUser = await findUserByEmail(userData.email);
  if (existingUser) {
    throw new Error("User already exists");
  }

  const hashedPassword = await bcrypt.hash(userData.password, 10);
  const verificationCode = generateVerificationCode(); // Generate a 6-digit code

  const user = await createUser({
    ...userData,
    password: hashedPassword,
    verified: false, // Set verified to false by default
    verificationCode, // Store the verification code
    createdAt: new Date().toISOString(),
  });

  // Remove password and verification code from response
  const { password, ...userWithoutPassword } = user.toJSON();

  return {
    status: 201,
    data: {
      ...userWithoutPassword,
      message: `Registration successful. Check your email for verification code: ${verificationCode}`, // In production, you'd email this instead of returning it
    },
  };
};

export const verifyUser = async (verificationData: {
  email: string;
  code: string;
}) => {
  const user = await verifyUserByEmail(
    verificationData.email,
    verificationData.code
  );
  if (!user) {
    throw new Error("Invalid verification code");
  }
  return { status: 200, data: user };
};

export const loginUser = async (email: string, password: string) => {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new Error("User not found");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new Error("Invalid credentials");
  }

  if (!user.verified) {
    throw new Error("Please verify your email before logging in");
  }

  const JWT_SECRET = process.env.JWT_SECRET!;
  const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET!;

  // Include both id and user_id for compatibility with AI service
  const tokenPayload = {
    id: user.id,
    user_id: user.id,
    email: user.email,
    name: user.name,
  };

  const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "1h" });
  const refreshToken = jwt.sign({ id: user.id }, REFRESH_TOKEN_SECRET, {
    expiresIn: "7d",
  });

  // Remove sensitive information from response
  const {
    password: pwd,
    verificationCode,
    ...userWithoutSensitiveInfo
  } = user.toJSON();

  return {
    user: userWithoutSensitiveInfo,
    token,
    refreshToken,
  };
};

export const verify = async (token: string) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: number;
    };

    const user = await findUserById(decoded.userId);
    if (!user) {
      throw new Error("User not found");
    }

    if (user.verified) {
      throw new Error("Account already verified");
    }

    await updateUser(user.id, {
      verified: true,
      email: user.email,
      password: user.password,
      name: user.name,
    });

    return {
      message: "Account verified successfully",
    };
  } catch (error) {
    throw new Error("Invalid or expired verification token");
  }
};

export const refreshToken = async (token: string) => {
  try {
    const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET!) as {
      id: number;
    };

    const user = await findUserById(decoded.id);
    if (!user) {
      throw new Error("User not found");
    }

    const JWT_SECRET = process.env.JWT_SECRET!;
    const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET!;

    // Include both id and user_id for compatibility with AI service
    const tokenPayload = {
      id: user.id,
      user_id: user.id,
      email: user.email,
      name: user.name,
    };

    const newToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "1h" });
    const newRefreshToken = jwt.sign({ id: user.id }, REFRESH_TOKEN_SECRET, {
      expiresIn: "7d",
    });

    return {
      token: newToken,
      refreshToken: newRefreshToken,
    };
  } catch (error) {
    throw new Error("Invalid refresh token");
  }
};
