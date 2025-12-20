// middlewares/auth.ts
import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";

export function auth(req: Request, res: Response, next: NextFunction) {
  const authToken = req.cookies.authToken;
  if (!authToken) {
    return res.status(401).json({ message: "Missing Authorization Info" });
  }

  try {
    const payload = jwt.verify(
      authToken,
      process.env.JWT_SECRET || "secret"
    ) as any;

    req.userId = payload.userId;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
}