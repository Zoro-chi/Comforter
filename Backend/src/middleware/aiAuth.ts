import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger";
import { AuthenticatedRequest } from "./auth";

/**
 * AI-specific authentication middleware that ensures proper token handling
 * for AI service integration
 */
export const AIAuthMiddleware = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // Check if user is already authenticated by previous middleware
    if (!req.user) {
      logger.warn("AI route accessed without authentication");
      return res.status(401).json({
        error: "Authentication required",
        message: "AI services require valid authentication",
      });
    }

    // Validate token expiration and structure for AI service compatibility
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({
        error: "Token missing",
        message: "Authorization token is required for AI services",
      });
    }

    try {
      // If previous middleware already authenticated the user (e.g. Firebase ID token)
      // trust that and avoid re-verifying with HS256. This allows RS256 Firebase tokens
      // to be accepted after verification by RequestAuthourizer.
      if (req.user && (req.user.id || req.user.firebase)) {
        // Ensure id is normalized
        req.user = {
          ...req.user,
          id: req.user.id || req.user.user_id || req.user.uid,
          roles: req.user.roles || ["user"],
        };

        // logger.info("AI authentication trusted from prior middleware", {
        //   user_id: req.user.id,
        //   endpoint: req.path,
        // });

        return next();
      }

      // Otherwise, verify token is still valid (this also checks expiration)
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

      // Ensure required fields for AI service are present
      if (!decoded.id && !decoded.user_id) {
        logger.warn(
          "Token missing required user identification for AI service"
        );
        return res.status(401).json({
          error: "Invalid token format",
          message: "Token must contain user identification for AI services",
        });
      }

      // Enhance request with AI-specific user context
      req.user = {
        ...req.user,
        id: decoded.id || decoded.user_id,
        email: decoded.email,
        name: decoded.name,
        roles: decoded.roles || ["user"],
      };

      // logger.info("AI authentication successful", {
      //   user_id: req.user.id,
      //   endpoint: req.path,
      // });

      return next();
    } catch (jwtError) {
      if (jwtError instanceof jwt.TokenExpiredError) {
        // logger.info("Token expired for AI service access", {
        //   user_id: req.user.id,
        // });
        return res.status(401).json({
          error: "Token expired",
          message: "Please refresh your authentication token",
          code: "TOKEN_EXPIRED",
        });
      }

      logger.warn("Invalid token for AI service", { error: jwtError });
      return res.status(401).json({
        error: "Invalid token",
        message: "Authentication token is invalid",
      });
    }
  } catch (error) {
    logger.error("AI authentication middleware error", { error });
    return res.status(500).json({
      error: "Authentication error",
      message: "Internal authentication error",
    });
  }
};

/**
 * Enhanced user context validator for AI services
 * Ensures all required user information is available
 */
export const validateAIUserContext = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user?.id) {
    logger.warn("AI service accessed without proper user context");
    return res.status(401).json({
      error: "User context missing",
      message: "User identification required for AI services",
    });
  }

  // Add user_id to request body if not present (for AI service compatibility)
  if (req.method === "POST" && req.body && !req.body.user_id) {
    req.body.user_id = req.user.id;
    // logger.debug("Added user_id to request body for AI service", {
    //   user_id: req.user.id,
    // });
  }

  next();
};
