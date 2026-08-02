import { Request, Response, NextFunction } from "express";

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: { code: "payload_too_large", message: "request body exceeds 1 MiB" } });
  }
  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({ error: { code: "invalid_json", message: "request body is not valid JSON" } });
  }
  console.error(err);
  res.status(500).json({ error: { code: "internal", message: "unexpected server error" } });
}
