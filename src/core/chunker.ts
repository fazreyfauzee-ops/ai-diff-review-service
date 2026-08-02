import { ParsedFileDiff } from "../types";

export const CHUNK_BYTES = 65536; // 64 KiB

/**
 * Groups already-parsed per-file diffs into chunks of at most CHUNK_BYTES,
 * never splitting a single file's diff across two chunks. A single file
 * whose own diff exceeds CHUNK_BYTES becomes its own (oversized) chunk.
 */
export function chunkFiles(files: ParsedFileDiff[]): ParsedFileDiff[][] {
  const chunks: ParsedFileDiff[][] = [];
  let current: ParsedFileDiff[] = [];
  let currentBytes = 0;

  for (const file of files) {
    const fileBytes = Buffer.byteLength(file.rawText, "utf8");

    if (current.length > 0 && currentBytes + fileBytes > CHUNK_BYTES) {
      chunks.push(current);
      current = [];
      currentBytes = 0;
    }

    current.push(file);
    currentBytes += fileBytes;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}
