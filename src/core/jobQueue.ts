import { Job, Finding } from "../types";
import { jobStore } from "./jobStore";
import { streamManager } from "../sse/streamManager";
import { parseUnifiedDiff } from "./diffParser";
import { chunkFiles } from "./chunker";
import { MockProvider } from "../providers/mockProviderAdapter";
import { LlmProvider, LlmUnavailableError } from "../providers/llmProvider";
import { ReviewProvider } from "../providers/provider.interface";

export const MAX_CONCURRENT_JOBS = 4;

class JobQueue {
  private runningCount = 0;
  private pending: string[] = [];

  enqueue(jobId: string) {
    this.pending.push(jobId);
    this.pump();
  }

  private pump() {
    while (this.runningCount < MAX_CONCURRENT_JOBS && this.pending.length > 0) {
      const jobId = this.pending.shift()!;
      this.runningCount++;
      this.process(jobId).finally(() => {
        this.runningCount--;
        this.pump();
      });
    }
  }

  private async process(jobId: string) {
    const job = jobStore.get(jobId);
    if (!job) return;

    jobStore.update(jobId, { status: "running" });
    streamManager.emit(jobId, "status", { status: "running" });

    try {
      const files = parseUnifiedDiff(job.diff);
      const chunks = chunkFiles(files);
      const provider: ReviewProvider = job.options.provider === "llm" ? new LlmProvider() : new MockProvider();

      const allFindings: Finding[] = [];
      const seen = new Set<string>();

      for (const chunk of chunks) {
        const findings = await provider.review(chunk);
        for (const f of findings) {
          if (!seen.has(f.id)) {
            seen.add(f.id);
            allFindings.push(f);
          }
        }
      }

      allFindings.sort((a, b) => {
        if (a.path !== b.path) return a.path < b.path ? -1 : 1;
        if (a.line !== b.line) return a.line - b.line;
        return a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0;
      });

      const fullUsage = {
        inputBytes: Buffer.byteLength(job.diff, "utf8"),
        chunks: chunks.length,
        cacheHit: false,
      };

      const truncated = allFindings.slice(0, job.options.maxFindings);

      for (const f of truncated) {
        streamManager.emit(jobId, "finding", f);
      }

      jobStore.update(jobId, {
        status: "done",
        findings: truncated,
        usage: fullUsage,
      });

      streamManager.emit(jobId, "done", { total: truncated.length, usage: fullUsage });
    } catch (err) {
      const code = err instanceof LlmUnavailableError ? "internal" : "invalid_diff";
      const message = (err as Error).message || "review failed";
      jobStore.update(jobId, {
        status: "failed",
        error: { code, message },
      });
      streamManager.emit(jobId, "status", { status: "failed", error: { code, message } });
      streamManager.emit(jobId, "done", { total: 0, usage: job.usage });
    }
  }
}

export const jobQueue = new JobQueue();
