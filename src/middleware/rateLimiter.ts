import { Request, Response, NextFunction } from "express";

const WINDOW_MS = 60_000;
const LIMIT = 30;

// Sliding window of request timestamps (single-tenant token, so one global window)
const timestamps: number[] = [];

export function rateLimiter(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  while (timestamps.length > 0 && now - timestamps[0] > WINDOW_MS) {
    timestamps.shift();
  }

  if (timestamps.length >= LIMIT) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    res.setHeader("Retry-After", String(retryAfterSec));
    return res.status(429).json({ error: { code: "rate_limited", message: "too many requests, slow down" } });
  }

  timestamps.push(now);
  next();
}
