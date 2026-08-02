export type Severity = "critical" | "high" | "medium" | "low";
export type Category = "security" | "correctness" | "performance" | "style";

export interface Finding {
  id: string;
  ruleId: string;
  path: string;
  line: number;
  severity: Severity;
  category: Category;
  title: string;
  evidence: string;
}

export interface ReviewOptions {
  provider: "mock" | "llm";
  maxFindings: number;
}

export type JobStatus = "queued" | "running" | "done" | "failed";

export interface Usage {
  inputBytes: number;
  chunks: number;
  cacheHit: boolean;
}

export interface Job {
  jobId: string;
  status: JobStatus;
  diff: string;
  options: ReviewOptions;
  findings: Finding[];
  usage: Usage;
  error?: { code: string; message: string };
  createdAt: number;
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
  };
}

// Parsed representation of one file's diff, with added-line line numbers resolved
export interface ParsedFileDiff {
  path: string;
  rawText: string; // the raw diff text block for this file (for chunking)
  addedLines: { line: number; text: string }[];
}
