import request from "supertest";
import express from "express";
import { jest, describe, it, expect, beforeEach } from "@jest/globals";

import authRouter from "../../src/routes/authRoute";
import * as authService from "../../src/service/authService";
import { httpLogger } from "../../src/utils/logger";
import { HandleErrorWithLogger } from "../../src/utils/error/handler";
import { NotFoundError, APIError } from "../../src/utils/error/errors";

// Define proper types for mocked functions
const mockedRegister = authService.register as jest.MockedFunction<
  typeof authService.register
>;
const mockedLogin = authService.login as jest.MockedFunction<
  typeof authService.login
>;
const mockedVerify = authService.verify as jest.MockedFunction<
  typeof authService.verify
>;
const mockedRefreshToken = authService.refreshToken as jest.MockedFunction<
  typeof authService.refreshToken
>;

// Mock the auth service
jest.mock("../../src/service/authService");

// Mock the logger
jest.mock("../../src/utils/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
  },
  httpLogger: jest.fn(
    (req: express.Request, res: express.Response, next: express.NextFunction) =>
      next()
  ),
}));

// Set up the Express app for testing
const app = express();
app.use(httpLogger);
app.use(express.json());
app.use("/api/auth", authRouter);
app.use(HandleErrorWithLogger);

describe("Auth Routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /register", () => {
    it("should register a new user", async () => {
      const userData = {
        email: "test@example.com",
        password: "password123",
        name: "Test User",
      };
      const registeredUser = {
        id: 1,
        email: "test@example.com",
        name: "Test User",
        message: "Registration successful. Verification email sent.",
      };
      mockedRegister.mockResolvedValue(registeredUser);

      const response = await request(app)
        .post("/api/auth/register")
        .send(userData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ response: registeredUser });
      expect(mockedRegister).toHaveBeenCalledWith(userData);
    });

    it("should handle registration errors", async () => {
      const userData = {
        email: "existing@example.com",
        password: "password123",
        name: "Test User",
      };
      mockedRegister.mockRejectedValue(new APIError("Email already exists"));

      const response = await request(app)
        .post("/api/auth/register")
        .send(userData);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Email already exists" });
    });
  });

  describe("POST /login", () => {
    it("should login a user", async () => {
      const loginData = {
        email: "test@example.com",
        password: "password123",
      };
      const loginResponse = {
        user: {
          id: 1,
          email: "test@example.com",
          name: "Test User",
        },
        token: "jwt-token",
        refreshToken: "refresh-token",
      };
      mockedLogin.mockResolvedValue(loginResponse);

      const response = await request(app)
        .post("/api/auth/login")
        .send(loginData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: loginResponse });
      expect(mockedLogin).toHaveBeenCalledWith(
        loginData.email,
        loginData.password
      );
    });

    it("should handle invalid credentials", async () => {
      const loginData = {
        email: "test@example.com",
        password: "wrongpassword",
      };
      mockedLogin.mockRejectedValue(new APIError("Invalid email or password"));

      const response = await request(app)
        .post("/api/auth/login")
        .send(loginData);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Invalid email or password" });
    });
  });

  describe("POST /verify", () => {
    it("should verify a user account", async () => {
      const verifyData = {
        token: "verification-token",
      };
      const verificationResponse = {
        message: "Account verified successfully",
      };
      mockedVerify.mockResolvedValue(verificationResponse);

      const response = await request(app)
        .post("/api/auth/verify")
        .send(verifyData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: verificationResponse });
      expect(mockedVerify).toHaveBeenCalledWith(verifyData.token);
    });

    it("should handle invalid verification token", async () => {
      const verifyData = {
        token: "invalid-token",
      };
      mockedVerify.mockRejectedValue(
        new APIError("Invalid or expired verification token")
      );

      const response = await request(app)
        .post("/api/auth/verify")
        .send(verifyData);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        message: "Invalid or expired verification token",
      });
    });
  });

  describe("POST /refresh-token", () => {
    it("should refresh the access token", async () => {
      const refreshData = {
        refreshToken: "refresh-token",
      };
      const refreshResponse = {
        token: "new-jwt-token",
        refreshToken: "new-refresh-token",
      };
      mockedRefreshToken.mockResolvedValue(refreshResponse);

      const response = await request(app)
        .post("/api/auth/refresh-token")
        .send(refreshData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ response: refreshResponse });
      expect(mockedRefreshToken).toHaveBeenCalledWith(refreshData.refreshToken);
    });

    it("should handle invalid refresh token", async () => {
      const refreshData = {
        refreshToken: "invalid-refresh-token",
      };
      mockedRefreshToken.mockRejectedValue(
        new APIError("Invalid refresh token")
      );

      const response = await request(app)
        .post("/api/auth/refresh-token")
        .send(refreshData);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Invalid refresh token" });
    });
  });

  describe("Error handling", () => {
    it("should handle unexpected errors", async () => {
      mockedLogin.mockImplementation(() => {
        throw new Error("Unexpected server error");
      });

      const response = await request(app).post("/api/auth/login").send({
        email: "test@example.com",
        password: "password123",
      });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ message: "Unexpected server error" });
    });
  });
});
