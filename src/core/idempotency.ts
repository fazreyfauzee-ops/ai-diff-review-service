import crypto from "crypto";

interface IdemRecord {
  bodyHash: string;
  jobId: string;
}

class IdempotencyStore {
  private map = new Map<string, IdemRecord>();

  static hashBody(rawBody: string): string {
    return crypto.createHash("sha256").update(rawBody).digest("hex");
  }

  /**
   * Returns:
   *  - { jobId } if this key+body was seen before (replay same jobId)
   *  - { conflict: true } if this key was seen before with a DIFFERENT body
   *  - null if this key is new
   */
  check(key: string, rawBody: string): { jobId: string } | { conflict: true } | null {
    const existing = this.map.get(key);
    if (!existing) return null;
    const bodyHash = IdempotencyStore.hashBody(rawBody);
    if (existing.bodyHash === bodyHash) {
      return { jobId: existing.jobId };
    }
    return { conflict: true };
  }

  record(key: string, rawBody: string, jobId: string) {
    this.map.set(key, { bodyHash: IdempotencyStore.hashBody(rawBody), jobId });
  }
}

export const idempotencyStore = new IdempotencyStore();
