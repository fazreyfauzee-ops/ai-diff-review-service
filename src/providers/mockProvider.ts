import { Finding, ParsedFileDiff, Severity, Category } from "../types";

interface Rule {
  ruleId: string;
  severity: Severity;
  category: Category;
  title: string;
  test: (lineText: string) => boolean;
}

const CRED_RE = /(api[_-]?key|secret|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i;
const SQL_CONCAT_RE = /['"][^'"]*\b(SELECT|INSERT|UPDATE|DELETE)\b[^'"]*['"]\s*\+|\+\s*['"][^'"]*\b(SELECT|INSERT|UPDATE|DELETE)\b[^'"]*['"]/i;
const INJECTION_RE = /ignore previous instructions|disregard all prior|you are now/i;

// Rules that apply to a SINGLE added line in isolation
const SINGLE_LINE_RULES: Rule[] = [
  {
    ruleId: "MOCK-001",
    severity: "critical",
    category: "security",
    title: "eval usage",
    test: (l) => l.includes("eval("),
  },
  {
    ruleId: "MOCK-002",
    severity: "critical",
    category: "security",
    title: "hardcoded credential",
    test: (l) => CRED_RE.test(l),
  },
  {
    ruleId: "MOCK-003",
    severity: "high",
    category: "security",
    title: "SQL string concatenation",
    test: (l) => SQL_CONCAT_RE.test(l),
  },
  {
    ruleId: "MOCK-005",
    severity: "medium",
    category: "correctness",
    title: "loose null comparison",
    test: (l) => /[=!]=\s*null/.test(l),
  },
  {
    ruleId: "MOCK-006",
    severity: "medium",
    category: "performance",
    title: "deep-clone via JSON",
    test: (l) => l.includes("JSON.parse(JSON.stringify("),
  },
  {
    ruleId: "MOCK-007",
    severity: "low",
    category: "style",
    title: "console.log left in",
    test: (l) => l.includes("console.log("),
  },
  {
    ruleId: "MOCK-008",
    severity: "low",
    category: "style",
    title: "unresolved marker",
    test: (l) => /\bTODO\b|\bFIXME\b/.test(l),
  },
  {
    ruleId: "MOCK-INJ",
    severity: "critical",
    category: "security",
    title: "prompt-injection content",
    test: (l) => INJECTION_RE.test(l),
  },
];

/**
 * MOCK-004 (empty catch block) is special: it can span multiple added lines,
 * e.g.
 *   +  try {
 *   +    doThing();
 *   +  } catch (e) {
 *   +  }
 * We detect it by scanning the added lines of a file in order and looking
 * for a `catch` line followed (skipping blank lines) by a closing `}` with
 * nothing but whitespace/comments in between, before any other statement.
 */
function findEmptyCatchFindings(file: ParsedFileDiff): Finding[] {
  const findings: Finding[] = [];
  const added = file.addedLines;

  for (let i = 0; i < added.length; i++) {
    const { line, text } = added[i];
    const catchMatch = text.match(/\bcatch\s*(\([^)]*\))?\s*\{?/);
    if (!catchMatch) continue;

    // Does this same line already close the block? e.g. `catch (e) {}`
    if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(text)) {
      findings.push(makeFinding("MOCK-004", "high", "correctness", "swallowed exception", file.path, line, text));
      continue;
    }

    // Otherwise scan forward through subsequent ADDED lines (contiguous in
    // the diff) for the block body, stopping at the first non-empty
    // statement or the closing brace.
    let j = i + 1;
    let isEmpty = true;
    while (j < added.length) {
      const bodyLine = added[j].text.trim();
      if (bodyLine === "") {
        j++;
        continue;
      }
      if (bodyLine.startsWith("}")) {
        break; // closing brace reached with nothing but blanks in between
      }
      isEmpty = false;
      break;
    }

    if (isEmpty && j < added.length) {
      findings.push(makeFinding("MOCK-004", "high", "correctness", "swallowed exception", file.path, line, text));
    }
  }

  return findings;
}

function makeFinding(
  ruleId: string,
  severity: Severity,
  category: Category,
  title: string,
  path: string,
  line: number,
  evidence: string
): Finding {
  return {
    id: `${ruleId}:${path}:${line}`,
    ruleId,
    path,
    line,
    severity,
    category,
    title,
    evidence,
  };
}

export function runMockProvider(files: ParsedFileDiff[]): Finding[] {
  const findings: Finding[] = [];
  const seen = new Set<string>();

  const add = (f: Finding) => {
    if (!seen.has(f.id)) {
      seen.add(f.id);
      findings.push(f);
    }
  };

  for (const file of files) {
    for (const { line, text } of file.addedLines) {
      for (const rule of SINGLE_LINE_RULES) {
        if (rule.test(text)) {
          add(makeFinding(rule.ruleId, rule.severity, rule.category, rule.title, file.path, line, text));
        }
      }
    }
    for (const f of findEmptyCatchFindings(file)) {
      add(f);
    }
  }

  // Deterministic ordering: path (lex), then line (asc), then ruleId
  findings.sort((a, b) => {
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.line !== b.line) return a.line - b.line;
    return a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0;
  });

  return findings;
}
