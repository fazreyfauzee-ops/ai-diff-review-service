import { ParsedFileDiff } from "../types";

/**
 * Splits a unified diff into per-file blocks and extracts added (+) lines
 * with their correct line number in the NEW file, using the @@ hunk headers.
 *
 * Example hunk header: @@ -38,6 +38,9 @@
 *   -38,6  -> old file starts at line 38, spans 6 lines
 *   +38,9  -> new file starts at line 38, spans 9 lines
 */

const FILE_HEADER_RE = /^diff --git a\/(.+) b\/(.+)$/;
const PLUS_HEADER_RE = /^\+\+\+ (?:b\/)?(.+)$/;
const MINUS_HEADER_RE = /^--- (?:a\/)?(.+)$/;
const HUNK_HEADER_RE = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export class InvalidDiffError extends Error {}

export function parseUnifiedDiff(diffText: string): ParsedFileDiff[] {
  if (!diffText || !diffText.trim()) {
    throw new InvalidDiffError("diff is empty");
  }

  const lines = diffText.split("\n");
  const files: ParsedFileDiff[] = [];

  let currentPath: string | null = null;
  let currentRawLines: string[] = [];
  let currentAdded: { line: number; text: string }[] = [];
  let newLineCursor = 0;
  let sawAnyHeader = false;

  const flush = () => {
    if (currentPath !== null) {
      files.push({
        path: currentPath,
        rawText: currentRawLines.join("\n"),
        addedLines: currentAdded,
      });
    }
    currentPath = null;
    currentRawLines = [];
    currentAdded = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const gitHeaderMatch = line.match(FILE_HEADER_RE);
    const plusMatch = line.match(PLUS_HEADER_RE);
    const hunkMatch = line.match(HUNK_HEADER_RE);

    if (gitHeaderMatch) {
      flush();
      currentPath = gitHeaderMatch[2];
      currentRawLines.push(line);
      sawAnyHeader = true;
      continue;
    }

    if (MINUS_HEADER_RE.test(line) && !gitHeaderMatch) {
      // "--- a/path" line - only starts a new file block if we don't already
      // have a git header driving it (plain diff without `diff --git`)
      if (currentPath === null) {
        currentRawLines.push(line);
      } else {
        currentRawLines.push(line);
      }
      continue;
    }

    if (plusMatch) {
      sawAnyHeader = true;
      if (currentPath === null) {
        currentPath = plusMatch[1];
      } else if (currentRawLines.length === 0 || !gitHeaderMatch) {
        // update path from +++ if we didn't get one from `diff --git`
        currentPath = plusMatch[1];
      }
      currentRawLines.push(line);
      continue;
    }

    if (hunkMatch) {
      newLineCursor = parseInt(hunkMatch[1], 10);
      currentRawLines.push(line);
      continue;
    }

    if (currentPath === null) {
      // Preamble/garbage before any recognizable header - ignore silently
      continue;
    }

    currentRawLines.push(line);

    if (line.startsWith("+") && !line.startsWith("+++")) {
      currentAdded.push({ line: newLineCursor, text: line.slice(1) });
      newLineCursor++;
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      // removed line - does not consume a new-file line number
    } else if (line.startsWith("\\")) {
      // "\ No newline at end of file" - ignore, no cursor change
    } else {
      // context line - present in both old and new file
      newLineCursor++;
    }
  }

  flush();

  if (!sawAnyHeader || files.length === 0) {
    throw new InvalidDiffError("could not parse any file headers from diff");
  }

  return files;
}
