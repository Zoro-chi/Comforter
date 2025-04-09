import { Request, Response, NextFunction } from "express";
import { TypeCheck, ValueError } from "@sinclair/typebox/compiler";
import { Type, TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { APIError } from "../utils/error/errors";

type RequestValidationSchema = {
  body?: TSchema;
  params?: TSchema;
  query?: TSchema;
};

/**
 * Middleware factory that validates request parts against provided schemas
 * @param schema Schema definition for request body, params, and/or query
 * @returns Express middleware function
 */
export const validateRequest = (schema: RequestValidationSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate request body if schema provided
      if (schema.body) {
        const validationResult = Value.Check(schema.body, req.body);
        if (!validationResult) {
          const errors = Array.from(Value.Errors(schema.body, req.body));
          throw new APIError(`Invalid request body: ${formatErrors(errors)}`);
        }
      }

      // Validate request params if schema provided
      if (schema.params) {
        const validationResult = Value.Check(schema.params, req.params);
        if (!validationResult) {
          const errors = Array.from(Value.Errors(schema.params, req.params));
          throw new APIError(
            `Invalid request parameters: ${formatErrors(errors)}`
          );
        }
      }

      // Validate request query if schema provided
      if (schema.query) {
        const validationResult = Value.Check(schema.query, req.query);
        if (!validationResult) {
          const errors = Array.from(Value.Errors(schema.query, req.query));
          throw new APIError(
            `Invalid query parameters: ${formatErrors(errors)}`
          );
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Format validation errors into a readable string
 * @param errors Array of validation errors
 * @returns Formatted error message
 */
function formatErrors(errors: ValueError[]): string {
  return errors.map((error) => `'${error.path}' ${error.message}`).join(", ");
}
