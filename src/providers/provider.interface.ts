import { Finding, ParsedFileDiff } from "../types";

export interface ReviewProvider {
  /** Reviews a single chunk (subset of files) and returns findings for it. */
  review(files: ParsedFileDiff[]): Promise<Finding[]>;
}
