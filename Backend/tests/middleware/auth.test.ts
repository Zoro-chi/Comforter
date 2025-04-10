import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import {
  RequestAuthourizer,
  AuthenticatedRequest,
} from "../../src/middleware/auth";
import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

jest.mock("jsonwebtoken");

describe("Auth Middleware", () => {
  let mockRequest: Partial<AuthenticatedRequest>;
  let mockResponse: Partial<Response>;
  let nextFunction: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    mockRequest = {
      headers: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis() as unknown as (
        code: number
      ) => Response,
      json: jest.fn() as unknown as (body: any) => Response,
    };
    nextFunction = jest.fn() as jest.Mock;
    process.env.JWT_SECRET = "test-secret";
  });

  it("should return 401 if no token is provided", () => {
    RequestAuthourizer(
      mockRequest as AuthenticatedRequest,
      mockResponse as Response,
      nextFunction
    );

    expect(mockResponse.status).toHaveBeenCalledWith(401);
    expect(mockResponse.json).toHaveBeenCalledWith({
      message: "Access denied. No token provided.",
    });
    expect(nextFunction).not.toHaveBeenCalled();
  });

  it("should return 400 if token is invalid", () => {
    mockRequest.headers = { authorization: "Bearer invalid-token" };

    // Mock jwt.verify to throw an error
    (jwt.verify as jest.Mock).mockImplementation(() => {
      throw new Error("Invalid token");
    });

    RequestAuthourizer(
      mockRequest as AuthenticatedRequest,
      mockResponse as Response,
      nextFunction
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      message: "Invalid token.",
    });
    expect(nextFunction).not.toHaveBeenCalled();
  });

  it("should call next() if token is valid", () => {
    mockRequest.headers = { authorization: "Bearer valid-token" };
    const decodedUser = { id: 1, email: "test@example.com" };

    // Mock jwt.verify to return a decoded user
    (jwt.verify as jest.Mock).mockReturnValue(decodedUser);

    RequestAuthourizer(
      mockRequest as AuthenticatedRequest,
      mockResponse as Response,
      nextFunction
    );

    expect(jwt.verify).toHaveBeenCalledWith(
      "valid-token",
      process.env.JWT_SECRET
    );
    expect(mockRequest.user).toEqual(decodedUser);
    expect(nextFunction).toHaveBeenCalled();
    expect(mockResponse.status).not.toHaveBeenCalled();
  });
});
