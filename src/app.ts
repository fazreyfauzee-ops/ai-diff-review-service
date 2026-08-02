import express from "express";
import healthRoute from "./routes/health";
import specRoute from "./routes/spec";
import reviewsRoute from "./routes/reviews";
import { authMiddleware } from "./middleware/auth";
import { rateLimiter } from "./middleware/rateLimiter";
import { errorHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  // Public routes - no auth
  app.use(healthRoute);
  app.use(specRoute);

  // JSON body parsing with 1 MiB limit (errors handled by errorHandler below)
  app.use(express.json({ limit: "1mb" }));

  // All /v1/* routes require auth
  app.use("/v1", authMiddleware);

  // Rate limit only applies to POST /v1/reviews
  app.post("/v1/reviews", rateLimiter);

  app.use(reviewsRoute);

  // 404 for anything else under /v1
  app.use("/v1", (req, res) => {
    res.status(404).json({ error: { code: "not_found", message: "route not found" } });
  });

  app.use(errorHandler);

  return app;
}
