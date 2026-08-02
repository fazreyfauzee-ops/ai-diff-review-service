import { Router } from "express";
import { CHUNK_BYTES } from "../core/chunker";
import { MAX_CONCURRENT_JOBS } from "../core/jobQueue";

const router = Router();

router.get("/spec", (req, res) => {
  res.json({
    specVersion: "1.0",
    providers: ["mock", "llm"],
    limits: {
      maxPayloadBytes: 1048576,
      chunkBytes: CHUNK_BYTES,
      maxConcurrentJobs: MAX_CONCURRENT_JOBS,
      rateLimitPerMinute: 30,
    },
  });
});

export default router;
