import { Router } from "express";

const router = Router();
const startedAt = Date.now();
const VERSION = "1.0.0";

router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    version: VERSION,
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
  });
});

export default router;
