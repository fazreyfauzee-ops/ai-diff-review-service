import { Finding, ParsedFileDiff } from "../types";
import { ReviewProvider } from "./provider.interface";

export class LlmUnavailableError extends Error {}

/**
 * Real-LLM review path. Credentials are read from environment variables
 * configured on THIS server (never sent by the client). If the model is
 * unreachable or misconfigured, this throws LlmUnavailableError so the
 * caller (jobQueue) can mark the job "failed" with a clear error instead
 * of crashing the process.
 */
export class LlmProvider implements ReviewProvider {
  private apiKey: string | undefined;
  private model: string;

  constructor() {
    this.apiKey = process.env.LLM_API_KEY;
    this.model = process.env.LLM_MODEL || "claude-sonnet-4-6";
  }

  async review(files: ParsedFileDiff[]): Promise<Finding[]> {
    if (!this.apiKey) {
      throw new LlmUnavailableError("LLM_API_KEY is not configured on the server");
    }

    const prompt = buildPrompt(files);

    let response: Response;
    try {
      response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 2048,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      throw new LlmUnavailableError(`LLM request failed: ${(err as Error).message}`);
    }

    if (!response.ok) {
      throw new LlmUnavailableError(`LLM returned status ${response.status}`);
    }

    const data: any = await response.json();
    const text = data?.content?.find((c: any) => c.type === "text")?.text;
    if (!text) {
      throw new LlmUnavailableError("LLM response had no text content");
    }

    try {
      const cleaned = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) throw new Error("expected array");
      return parsed as Finding[];
    } catch (err) {
      throw new LlmUnavailableError(`Could not parse LLM findings JSON: ${(err as Error).message}`);
    }
  }
}

function buildPrompt(files: ParsedFileDiff[]): string {
  const diffText = files.map((f) => f.rawText).join("\n");
  return `You are a code reviewer. Review the following unified diff and return ONLY a JSON array of findings, no prose, no markdown fences. Each finding must have: id, ruleId, path, line, severity (critical|high|medium|low), category (security|correctness|performance|style), title, evidence.

Diff:
${diffText}`;
}
