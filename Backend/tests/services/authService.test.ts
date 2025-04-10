import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import * as authService from "../../src/service/authService";
import * as userRepository from "../../src/repository/user";
import { APIError } from "../../src/utils/error/errors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import * as codeGenerator from "../../src/utils/codeGenerator";

// Mock dependencies
jest.mock("../../src/repository/user");
jest.mock("bcrypt");
jest.mock("jsonwebtoken");
jest.mock("../../src/utils/codeGenerator");

// Define proper types for mocked functions
const mockedFindByEmail = userRepository.findUserByEmail as jest.MockedFunction<
  typeof userRepository.findUserByEmail
>;
const mockedCreate = userRepository.createUser as jest.MockedFunction<
  typeof userRepository.createUser
>;
const mockedUpdate = userRepository.updateUser as jest.MockedFunction<
  typeof userRepository.updateUser
>;
const mockedFindById = userRepository.findUserById as jest.MockedFunction<
  typeof userRepository.findUserById
>;
const mockedGenerateCode =
  codeGenerator.generateVerificationCode as jest.MockedFunction<
    typeof codeGenerator.generateVerificationCode
  >;

describe("Auth Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "test-secret";
    process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  });

  describe("register", () => {
    it("should register a new user", async () => {
      // Mock data
      const userData = {
        email: "test@example.com",
        password: "password123",
        name: "Test User",
      };
      const hashedPassword = "hashed_password";
      const verificationCode = "ABC123";
      const createdUser = {
        id: 1,
        email: "test@example.com",
        name: "Test User",
        password: hashedPassword,
        verificationCode,
        is_verified: false,
        created_at: new Date(),
        updated_at: new Date(),
        toJSON: () => ({
          id: 1,
          email: "test@example.com",
          name: "Test User",
          password: hashedPassword,
          verificationCode,
          is_verified: false,
          created_at: new Date(),
          updated_at: new Date(),
        }),
      };

      // Mock implementations
      mockedFindByEmail.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      mockedGenerateCode.mockReturnValue(verificationCode);
      mockedCreate.mockResolvedValue(createdUser as any);

      // Test
      const result = await authService.registerUser(userData);

      // Assertions
      expect(mockedFindByEmail).toHaveBeenCalledWith(userData.email);
      expect(bcrypt.hash).toHaveBeenCalledWith(
        userData.password,
        expect.any(Number)
      );
      expect(mockedGenerateCode).toHaveBeenCalledWith();
      expect(mockedCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          email: userData.email,
          name: userData.name,
          password: hashedPassword,
          verified: false,
          verificationCode,
        })
      );
      expect(result).toMatchObject({
        status: 201,
        data: expect.objectContaining({
          id: 1,
          email: "test@example.com",
          name: "Test User",
          message: expect.stringContaining("Registration successful"),
        }),
      });
    });

    it("should throw error if email already exists", async () => {
      // Mock data
      const userData = {
        email: "existing@example.com",
        password: "password123",
        name: "Test User",
      };
      const existingUser = {
        id: 1,
        email: "existing@example.com",
      };

      // Mock implementation
      mockedFindByEmail.mockResolvedValue(existingUser as any);

      // Test & Assertion
      await expect(authService.registerUser(userData)).rejects.toThrow(
        "Email already exists"
      );
    });
  });

  describe("login", () => {
    it("should login a user with correct credentials", async () => {
      // Mock data
      const email = "test@example.com";
      const password = "password123";
      const user = {
        id: 1,
        email: "test@example.com",
        name: "Test User",
        password: "hashed_password",
        is_verified: true,
      };

      // Mock implementations
      mockedFindByEmail.mockResolvedValue(user as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockImplementation((payload, secret, options) => {
        if (secret === process.env.JWT_SECRET) return "access-token";
        if (secret === process.env.REFRESH_TOKEN_SECRET) return "refresh-token";
        return "";
      });

      // Test
      const result = await authService.loginUser(email, password);

      // Assertions
      expect(mockedFindByEmail).toHaveBeenCalledWith(email);
      expect(bcrypt.compare).toHaveBeenCalledWith(password, user.password);
      expect(result).toEqual({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
        token: "access-token",
        refreshToken: "refresh-token",
      });
    });

    it("should throw error if user not found", async () => {
      // Mock implementation
      mockedFindByEmail.mockResolvedValue(null);

      // Test & Assertion
      await expect(
        authService.login("nonexistent@example.com", "password")
      ).rejects.toThrow("Invalid email or password");
    });

    it("should throw error if password is incorrect", async () => {
      // Mock data
      const user = {
        id: 1,
        email: "test@example.com",
        password: "hashed_password",
        is_verified: true,
      };

      // Mock implementations
      mockedFindByEmail.mockResolvedValue(user as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      // Test & Assertion
      await expect(
        authService.login("test@example.com", "wrong_password")
      ).rejects.toThrow("Invalid email or password");
    });

    it("should throw error if account is not verified", async () => {
      // Mock data
      const user = {
        id: 1,
        email: "test@example.com",
        password: "hashed_password",
        is_verified: false,
      };

      // Mock implementations
      mockedFindByEmail.mockResolvedValue(user as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      // Test & Assertion
      await expect(
        authService.login("test@example.com", "password")
      ).rejects.toThrow("Please verify your email before logging in");
    });
  });

  describe("verify", () => {
    it("should verify a user with valid token", async () => {
      // Mock data
      const token = "valid-token";
      const decodedToken = { userId: 1 };
      const user = {
        id: 1,
        email: "test@example.com",
        is_verified: false,
      };

      // Mock implementations
      (jwt.verify as jest.Mock).mockReturnValue(decodedToken);
      mockedFindById.mockResolvedValue(user as any);
      mockedUpdate.mockResolvedValue([
        1,
        [{ ...user, is_verified: true }],
      ] as any);

      // Test
      const result = await authService.verify(token);

      // Assertions
      expect(jwt.verify).toHaveBeenCalledWith(token, process.env.JWT_SECRET);
      expect(mockedFindById).toHaveBeenCalledWith(decodedToken.userId);
      expect(mockedUpdate).toHaveBeenCalledWith(user.id, { is_verified: true });
      expect(result).toEqual({
        message: "Account verified successfully",
      });
    });

    it("should throw error if token is invalid", async () => {
      // Mock implementation
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error("Invalid token");
      });

      // Test & Assertion
      await expect(authService.verify("invalid-token")).rejects.toThrow(
        "Invalid or expired verification token"
      );
    });

    it("should throw error if user not found", async () => {
      // Mock implementations
      (jwt.verify as jest.Mock).mockReturnValue({ userId: 999 });
      mockedFindById.mockResolvedValue(null);

      // Test & Assertion
      await expect(authService.verify("valid-token")).rejects.toThrow(
        "User not found"
      );
    });

    it("should throw error if account is already verified", async () => {
      // Mock data
      const user = {
        id: 1,
        email: "test@example.com",
        is_verified: true,
      };

      // Mock implementations
      (jwt.verify as jest.Mock).mockReturnValue({ userId: 1 });
      mockedFindById.mockResolvedValue(user as any);

      // Test & Assertion
      await expect(authService.verify("valid-token")).rejects.toThrow(
        "Account already verified"
      );
    });
  });

  describe("refreshToken", () => {
    it("should refresh tokens with valid refresh token", async () => {
      // Mock data
      const refreshToken = "valid-refresh-token";
      const decodedToken = { userId: 1 };
      const user = {
        id: 1,
        email: "test@example.com",
        name: "Test User",
      };

      // Mock implementations
      (jwt.verify as jest.Mock).mockReturnValue(decodedToken);
      mockedFindById.mockResolvedValue(user as any);
      (jwt.sign as jest.Mock).mockImplementation((payload, secret, options) => {
        if (secret === process.env.JWT_SECRET) return "new-access-token";
        if (secret === process.env.REFRESH_TOKEN_SECRET)
          return "new-refresh-token";
        return "";
      });

      // Test
      const result = await authService.refreshToken(refreshToken);

      // Assertions
      expect(jwt.verify).toHaveBeenCalledWith(
        refreshToken,
        process.env.REFRESH_TOKEN_SECRET
      );
      expect(mockedFindById).toHaveBeenCalledWith(decodedToken.userId);
      expect(result).toEqual({
        token: "new-access-token",
        refreshToken: "new-refresh-token",
      });
    });

    it("should throw error if refresh token is invalid", async () => {
      // Mock implementation
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error("Invalid token");
      });

      // Test & Assertion
      await expect(
        authService.refreshToken("invalid-refresh-token")
      ).rejects.toThrow("Invalid refresh token");
    });

    it("should throw error if user not found", async () => {
      // Mock implementations
      (jwt.verify as jest.Mock).mockReturnValue({ userId: 999 });
      mockedFindById.mockResolvedValue(null);

      // Test & Assertion
      await expect(
        authService.refreshToken("valid-refresh-token")
      ).rejects.toThrow("User not found");
    });
  });
});
