import { Finding, ParsedFileDiff } from "../types";
import { ReviewProvider } from "./provider.interface";
import { runMockProvider } from "./mockProvider";

export class MockProvider implements ReviewProvider {
  async review(files: ParsedFileDiff[]): Promise<Finding[]> {
    return runMockProvider(files);
  }
}
