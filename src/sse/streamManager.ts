import { Response } from "express";

interface SseEvent {
  event: "status" | "finding" | "done";
  data: unknown;
}

class StreamManager {
  // jobId -> full ordered history of events emitted so far
  private history = new Map<string, SseEvent[]>();
  // jobId -> currently-connected live clients
  private subscribers = new Map<string, Set<Response>>();

  private ensure(jobId: string) {
    if (!this.history.has(jobId)) this.history.set(jobId, []);
    if (!this.subscribers.has(jobId)) this.subscribers.set(jobId, new Set());
  }

  emit(jobId: string, event: SseEvent["event"], data: unknown) {
    this.ensure(jobId);
    const entry: SseEvent = { event, data };
    this.history.get(jobId)!.push(entry);
    for (const res of this.subscribers.get(jobId)!) {
      writeEvent(res, entry);
    }
  }

  /** Attach a new client: replay full history, then keep streaming live events. */
  subscribe(jobId: string, res: Response) {
    this.ensure(jobId);
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    for (const entry of this.history.get(jobId)!) {
      writeEvent(res, entry);
    }

    const isDone = this.history.get(jobId)!.some((e) => e.event === "done");
    if (isDone) {
      res.end();
      return;
    }

    this.subscribers.get(jobId)!.add(res);
    res.on("close", () => {
      this.subscribers.get(jobId)?.delete(res);
    });
  }
}

function writeEvent(res: Response, entry: SseEvent) {
  res.write(`event: ${entry.event}\ndata: ${JSON.stringify(entry.data)}\n\n`);
}

export const streamManager = new StreamManager();
