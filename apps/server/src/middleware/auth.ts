import type { NextFunction, Request, Response } from "express";
import { adminAuth } from "../firebase.js";

declare global {
  namespace Express {
    interface Request { user?: { uid: string; email?: string } }
  }
}
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing Firebase bearer token." }); return;
    }
    const decoded = await adminAuth.verifyIdToken(header.slice(7));
    req.user = { uid: decoded.uid, email: decoded.email };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired authentication token." });
  }
}
