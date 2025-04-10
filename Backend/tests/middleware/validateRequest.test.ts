import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { validateRequest } from "../../src/middleware/validateRequest";
import { Request, Response } from "express";
import { Type } from "@sinclair/typebox";
import { APIError } from "../../src/utils/error/errors";

describe("Validate Request Middleware", () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: jest.MockedFunction<any>;

  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      status: jest.fn().mockReturnThis() as unknown as (
        code: number
      ) => Response,
      json: jest.fn().mockReturnThis() as unknown as (body: any) => Response,
    };
    nextFunction = jest.fn();
  });

  it("should validate body correctly", () => {
    const schema = {
      body: Type.Object({
        name: Type.String(),
        age: Type.Number(),
      }),
    };

    mockRequest.body = { name: "John", age: 30 };

    const middleware = validateRequest(schema);
    middleware(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(nextFunction).toHaveBeenCalled();
    expect(nextFunction).not.toHaveBeenCalledWith(expect.any(Error));
  });

  it("should fail validation when body is incorrect", () => {
    const schema = {
      body: Type.Object({
        name: Type.String(),
        age: Type.Number(),
      }),
    };

    mockRequest.body = { name: "John", age: "30" }; // Age should be a number not string

    const middleware = validateRequest(schema);
    middleware(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(nextFunction).toHaveBeenCalledWith(expect.any(APIError));
  });

  it("should validate query parameters correctly", () => {
    const schema = {
      query: Type.Object({
        page: Type.Optional(Type.Number()),
        limit: Type.Optional(Type.Number()),
      }),
    };

    mockRequest.query = { page: "1", limit: "10" }; // Express converts query params to strings

    const middleware = validateRequest(schema);
    middleware(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(nextFunction).toHaveBeenCalled();
    expect(nextFunction).not.toHaveBeenCalledWith(expect.any(Error));
  });

  it("should validate path parameters correctly", () => {
    const schema = {
      params: Type.Object({
        id: Type.String(),
      }),
    };

    mockRequest.params = { id: "123" };

    const middleware = validateRequest(schema);
    middleware(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(nextFunction).toHaveBeenCalled();
    expect(nextFunction).not.toHaveBeenCalledWith(expect.any(Error));
  });

  it("should handle multiple validation sources", () => {
    const schema = {
      body: Type.Object({
        name: Type.String(),
      }),
      query: Type.Object({
        page: Type.Number(),
      }),
      params: Type.Object({
        id: Type.String(),
      }),
    };

    mockRequest.body = { name: "John" };
    mockRequest.query = { page: "1" };
    mockRequest.params = { id: "123" };

    const middleware = validateRequest(schema);
    middleware(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(nextFunction).toHaveBeenCalled();
    expect(nextFunction).not.toHaveBeenCalledWith(expect.any(Error));
  });

  it("should validate complex objects", () => {
    const schema = {
      body: Type.Object({
        user: Type.Object({
          name: Type.String(),
          email: Type.String({ format: "email" }),
          address: Type.Object({
            street: Type.String(),
            city: Type.String(),
          }),
        }),
      }),
    };

    mockRequest.body = {
      user: {
        name: "John",
        email: "john@example.com",
        address: {
          street: "123 Main St",
          city: "Anytown",
        },
      },
    };

    const middleware = validateRequest(schema);
    middleware(mockRequest as Request, mockResponse as Response, nextFunction);

    expect(nextFunction).toHaveBeenCalled();
    expect(nextFunction).not.toHaveBeenCalledWith(expect.any(Error));
  });
});
