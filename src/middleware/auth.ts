import { Request, Response, NextFunction } from "express";

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers["authorization"];
  const expected = process.env.BEARER_TOKEN;

  if (!expected) {
    // Misconfiguration on our side - treat as internal error, not the caller's fault
    return res.status(500).json({ error: { code: "internal", message: "server auth not configured" } });
  }

  if (!header || !header.startsWith("Bearer ") || header.slice(7) !== expected) {
    return res.status(401).json({ error: { code: "unauthorized", message: "missing or invalid bearer token" } });
  }

  next();
}
