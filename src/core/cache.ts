import crypto from "crypto";
import { ReviewOptions } from "../types";

export class ResultCache {
  // cacheKey -> jobId of the ORIGINAL job that computed this result
  private map = new Map<string, string>();

  static key(diff: string, options: ReviewOptions): string {
    const normalized = JSON.stringify({ diff, options });
    return crypto.createHash("sha256").update(normalized).digest("hex");
  }

  get(cacheKey: string): string | undefined {
    return this.map.get(cacheKey);
  }

  set(cacheKey: string, jobId: string) {
    if (!this.map.has(cacheKey)) {
      this.map.set(cacheKey, jobId);
    }
  }
}

export const resultCache = new ResultCache();
