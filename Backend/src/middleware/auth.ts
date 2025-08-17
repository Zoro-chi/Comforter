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
      req.user = {
        id: fbUser.uid || fbUser.uid || fbUser.uid,
        email: fbUser.email,
        firebase: true,
      };
      return next();
    } catch (fbErr) {
      return res.status(400).json({ message: "Invalid token." });
    }
  }
};
