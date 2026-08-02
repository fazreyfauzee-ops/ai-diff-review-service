import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { jobStore } from "../core/jobStore";
import { jobQueue } from "../core/jobQueue";
import { resultCache, ResultCache } from "../core/cache";
import { idempotencyStore } from "../core/idempotency";
import { parseUnifiedDiff, InvalidDiffError } from "../core/diffParser";
import { streamManager } from "../sse/streamManager";
import { ReviewOptions, Job } from "../types";

const router = Router();

router.post("/v1/reviews", (req: Request, res: Response) => {
  const body = req.body;

  if (typeof body?.diff !== "string" || body.diff.trim() === "") {
    return res.status(422).json({ error: { code: "invalid_diff", message: "diff is missing or empty" } });
  }

  // Validate it's parseable as a unified diff up front (fast fail, before queuing)
  try {
    parseUnifiedDiff(body.diff);
  } catch (err) {
    if (err instanceof InvalidDiffError) {
      return res.status(422).json({ error: { code: "invalid_diff", message: err.message } });
    }
    throw err;
  }

  const options: ReviewOptions = {
    provider: body.options?.provider === "llm" ? "llm" : "mock",
    maxFindings: typeof body.options?.maxFindings === "number" ? body.options.maxFindings : 100,
  };

  const rawBody = JSON.stringify({ diff: body.diff, options });
  const idemKey = req.headers["idempotency-key"] as string | undefined;

  if (idemKey) {
    const check = idempotencyStore.check(idemKey, rawBody);
    if (check && "conflict" in check) {
      return res.status(409).json({ error: { code: "idempotency_conflict", message: "Idempotency-Key reused with a different body" } });
    }
    if (check && "jobId" in check) {
      const existing = jobStore.get(check.jobId);
      return res.status(202).json({ jobId: check.jobId, status: existing?.status ?? "queued" });
    }
  }

  // Caching: identical {diff, options} => reuse the same result, mark cacheHit
  const cacheKey = ResultCache.key(body.diff, options);
  const cachedJobId = resultCache.get(cacheKey);

  if (cachedJobId) {
    const cachedJob = jobStore.get(cachedJobId);
    if (cachedJob && cachedJob.status === "done") {
      const jobId = uuidv4();
      const job: Job = {
        jobId,
        status: "done",
        diff: body.diff,
        options,
        findings: cachedJob.findings,
        usage: { ...cachedJob.usage, cacheHit: true },
        createdAt: Date.now(),
      };
      jobStore.create(job);
      streamManager.emit(jobId, "status", { status: "done" });
      for (const f of job.findings) streamManager.emit(jobId, "finding", f);
      streamManager.emit(jobId, "done", { total: job.findings.length, usage: job.usage });

      if (idemKey) idempotencyStore.record(idemKey, rawBody, jobId);
      return res.status(202).json({ jobId, status: "queued" });
    }
  }

  const jobId = uuidv4();
  const job: Job = {
    jobId,
    status: "queued",
    diff: body.diff,
    options,
    findings: [],
    usage: { inputBytes: Buffer.byteLength(body.diff, "utf8"), chunks: 0, cacheHit: false },
    createdAt: Date.now(),
  };
  jobStore.create(job);
  resultCache.set(cacheKey, jobId);
  if (idemKey) idempotencyStore.record(idemKey, rawBody, jobId);

  jobQueue.enqueue(jobId);

  res.status(202).json({ jobId, status: "queued" });
});

router.get("/v1/reviews/:jobId", (req: Request, res: Response) => {
  const job = jobStore.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: { code: "not_found", message: "job not found" } });
  }
  res.status(200).json({
    jobId: job.jobId,
    status: job.status,
    findings: job.status === "done" ? job.findings : undefined,
    usage: job.usage,
    error: job.error,
  });
});

router.get("/v1/reviews/:jobId/stream", (req: Request, res: Response) => {
  const job = jobStore.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: { code: "not_found", message: "job not found" } });
  }
  streamManager.subscribe(req.params.jobId, res);
});

export default router;
