import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { verifyTokenDirectly } from "../service/firebaseService";

export interface AuthenticatedRequest extends Request {
  user?: any;
}

export const RequestAuthourizer = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res
      .status(401)
      .json({ message: "Access denied. No token provided." });
  }

  try {
    // First try verifying with the backend JWT secret (HS256 tokens)
    const decoded = jwt.verify(token, process.env.JWT_SECRET!);
    req.user = decoded;
    return next();
  } catch (err) {
    // If HS verification fails, try Firebase verification (ID tokens are RS256)
    try {
      const fbUser = await verifyTokenDirectly(token);
      // normalize to req.user shape expected elsewhere
      const fb: any = fbUser;
      req.user = {
        // keep any pre-existing id if present (from custom claims), otherwise include firebase uid
        id: fb.customClaims?.id || fb.id || fb.uid || undefined,
        firebaseUid: fb.uid,
        email: fb.email,
        firebase: true,
        // include raw firebase token claims for downstream use if needed
        firebaseClaims: fb,
      };
      return next();
    } catch (fbErr) {
      // Return a clear, retryable 401 so clients know they should try
      // refreshing their Firebase ID token and retry the request.
      return res.status(401).json({
        error: "INVALID_OR_EXPIRED_FIREBASE_TOKEN",
        message: (fbErr as any)?.message || "Invalid or expired token",
      });
    }
  }
};
