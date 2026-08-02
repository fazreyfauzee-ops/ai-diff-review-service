import { Job } from "../types";

class JobStore {
  private jobs = new Map<string, Job>();

  create(job: Job) {
    this.jobs.set(job.jobId, job);
  }

  get(jobId: string): Job | undefined {
    return this.jobs.get(jobId);
  }

  update(jobId: string, patch: Partial<Job>) {
    const job = this.jobs.get(jobId);
    if (!job) return;
    Object.assign(job, patch);
  }
}

export const jobStore = new JobStore();
