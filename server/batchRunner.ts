import crypto from 'crypto';
import type {
  AssessmentThresholds,
  AuthUser,
  BatchItem,
  BatchJob,
  DisasterType,
} from '../src/types/sitescan.ts';
import { runDemoInference } from './demoInference.ts';
import { getSampleById } from './samples.ts';
import type { SiteScanStore } from './store.ts';

export class BatchRunner {
  private timers = new Map<string, NodeJS.Timeout>();

  constructor(private store: SiteScanStore) {}

  createJob(params: {
    name: string;
    sampleIds: string[];
    includeFailureTest?: boolean;
    thresholds: AssessmentThresholds;
    user: AuthUser;
  }): BatchJob {
    const now = new Date().toISOString();
    const items: BatchItem[] = params.sampleIds.map((sampleId, idx) => {
      const sample = getSampleById(sampleId);
      return {
        id: `BI-${crypto.randomBytes(3).toString('hex')}-${idx}`,
        pairName: sample ? sample.name : sampleId,
        disasterType: (sample?.disasterType ?? 'other') as DisasterType,
        sampleId: sample ? sample.id : null,
        status: 'queued',
        progress: 0,
        retries: 0,
        errorMessage: null,
        assessmentId: null,
        buildingCount: null,
        startedAt: null,
        finishedAt: null,
      };
    });

    if (params.includeFailureTest) {
      items.push({
        id: `BI-FAIL-${crypto.randomBytes(3).toString('hex')}`,
        pairName: 'Mismatched Pair (Dimension Validation Check)',
        disasterType: 'flood',
        sampleId: null,
        status: 'queued',
        progress: 0,
        retries: 0,
        errorMessage: null,
        assessmentId: null,
        buildingCount: null,
        startedAt: null,
        finishedAt: null,
      });
    }

    const job: BatchJob = {
      id: `BAT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      name: params.name.trim() || 'Untitled Batch Queue',
      status: 'running',
      progress: 0,
      totalItems: items.length,
      completedItems: 0,
      failedItems: 0,
      thresholds: params.thresholds,
      items,
      createdBy: { id: params.user.id, name: params.user.name },
      createdAt: now,
      updatedAt: now,
    };

    this.store.addBatchJob(job);
    this.schedule(job.id, params.user);
    return job;
  }

  pauseJob(jobId: string): BatchJob | null {
    const job = this.store.getBatchJobById(jobId);
    if (!job) return null;
    this.clearTimer(jobId);
    if (job.status === 'running' || job.status === 'queued') {
      job.status = 'paused';
      for (const item of job.items) {
        if (item.status === 'processing') {
          item.status = 'queued';
          item.progress = 0;
        }
      }
      job.updatedAt = new Date().toISOString();
      this.store.save();
    }
    return job;
  }

  resumeJob(jobId: string, user: AuthUser): BatchJob | null {
    const job = this.store.getBatchJobById(jobId);
    if (!job) return null;
    const hasQueued = job.items.some((i) => i.status === 'queued');
    if (!hasQueued) return job;
    job.status = 'running';
    job.updatedAt = new Date().toISOString();
    this.store.save();
    this.schedule(job.id, user);
    return job;
  }

  retryFailed(jobId: string, itemId: string | undefined, user: AuthUser): BatchJob | null {
    const job = this.store.getBatchJobById(jobId);
    if (!job) return null;
    let changed = false;
    for (const item of job.items) {
      if (item.status === 'failed' && (!itemId || item.id === itemId)) {
        item.status = 'queued';
        item.progress = 0;
        item.retries += 1;
        item.errorMessage = null;
        item.finishedAt = null;
        changed = true;
      }
    }
    if (changed) {
      job.status = 'running';
      this.recomputeTotals(job);
      this.store.save();
      this.schedule(job.id, user);
    }
    return job;
  }

  cancelTimer(jobId: string): void {
    this.clearTimer(jobId);
  }

  private clearTimer(jobId: string): void {
    const existing = this.timers.get(jobId);
    if (existing) {
      clearInterval(existing);
      this.timers.delete(jobId);
    }
  }

  private recomputeTotals(job: BatchJob): void {
    const completed = job.items.filter((i) => i.status === 'completed').length;
    const failed = job.items.filter((i) => i.status === 'failed').length;
    const pctSum = job.items.reduce((acc, item) => {
      if (item.status === 'completed' || item.status === 'failed' || item.status === 'skipped') {
        return acc + 100;
      }
      return acc + item.progress;
    }, 0);
    job.completedItems = completed;
    job.failedItems = failed;
    job.totalItems = job.items.length;
    job.progress = job.totalItems > 0 ? Math.round(pctSum / job.totalItems) : 100;
    job.updatedAt = new Date().toISOString();
  }

  private schedule(jobId: string, user: AuthUser): void {
    this.clearTimer(jobId);
    const timer = setInterval(() => {
      const job = this.store.getBatchJobById(jobId);
      if (!job || job.status !== 'running') {
        this.clearTimer(jobId);
        return;
      }

      let active = job.items.find((i) => i.status === 'processing');
      if (!active) {
        active = job.items.find((i) => i.status === 'queued');
        if (!active) {
          this.recomputeTotals(job);
          if (job.failedItems > 0 && job.completedItems === 0) job.status = 'failed';
          else if (job.failedItems > 0) job.status = 'completed_with_errors';
          else job.status = 'completed';
          this.store.save();
          this.clearTimer(jobId);
          return;
        }
        active.status = 'processing';
        active.progress = 20;
        active.startedAt = new Date().toISOString();
        this.recomputeTotals(job);
        this.store.save();
        return;
      }

      active.progress = Math.min(100, active.progress + 40);
      if (active.progress >= 100) {
        if (!active.sampleId) {
          active.status = 'failed';
          active.progress = 0;
          active.errorMessage =
            'Dimension mismatch: pre (1376×768px) and post (1280×720px) images are not pixel-aligned.';
          active.finishedAt = new Date().toISOString();
        } else {
          const sample = getSampleById(active.sampleId);
          if (!sample) {
            active.status = 'failed';
            active.progress = 0;
            active.errorMessage = 'Referenced sample dataset is unavailable.';
            active.finishedAt = new Date().toISOString();
          } else {
            const assessment = runDemoInference({
              id: `ASM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
              title: `${sample.name} (Batch ${job.id})`,
              sampleId: sample.id,
              sourceType: 'batch',
              disasterType: sample.disasterType,
              locationLabel: sample.locationLabel,
              width: sample.width,
              height: sample.height,
              georeferenced: sample.georeferenced,
              bounds: sample.bounds,
              preImageUrl: sample.preImageUrl,
              postImageUrl: sample.postImageUrl,
              postSynthesisType: sample.postSynthesisType,
              thresholds: job.thresholds,
              createdBy: user,
            });
            this.store.addAssessment(assessment);
            active.status = 'completed';
            active.assessmentId = assessment.id;
            active.buildingCount = assessment.summary.totalBuildings;
            active.finishedAt = new Date().toISOString();
          }
        }
      }
      this.recomputeTotals(job);
      this.store.save();
    }, 650);

    this.timers.set(jobId, timer);
  }
}
