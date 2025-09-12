import { Request, Response, NextFunction } from "express";
import { AuthorizeError, NotFoundError, ValidationError } from "./errors";
import { logger } from "../logger";
import { STATUS_CODES } from "./status-codes";

export const HandleErrorWithLogger = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let reportError = true;
  let status = STATUS_CODES.INTERNAL_ERROR;
  let data = { message: error.message };

  // Skip common / known errors
  [NotFoundError, ValidationError, AuthorizeError].forEach((typeOfError) => {
    if (error instanceof typeOfError) {
      reportError = false;
      status = (error as any).status; // Ensure you are getting status from error instance
      data = { message: error.message };
    }
  });

  if (reportError) {
    // Error reporting tools implementation e.g., Cloudwatch, Sentry etc.
    logger.error("Application error occurred", {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
  } else {
    logger.warn("Common user error", {
      message: error.message,
      name: error.name,
    }); // Ignore common errors caused by user
  }

  return res.status(status).json(data);
};

export const HandleUnCaughtException = async (error: Error) => {
  // Error report / monitoring tools
  logger.error("Uncaught exception occurred", {
    message: error.message,
    stack: error.stack,
    name: error.name,
  });
  // Recover
  process.exit(1);
};
