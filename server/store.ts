import fs from 'fs';
import path from 'path';
import type { Assessment, BatchJob } from '../src/types/sitescan.ts';
import { createSeededDemoUsers, toPublicUser, type StoredUser } from './auth.ts';
import { DEFAULT_THRESHOLDS, runDemoInference } from './demoInference.ts';
import { SAMPLE_PAIRS } from './samples.ts';

export interface PlatformSettings {
  defaultThresholds: {
    detectionConfidence: number;
    damageConfidence: number;
    minBuildingAreaPx: number;
    gridCols: number;
    gridRows: number;
  };
  autoIncludeDisclaimerInExports: boolean;
  demoModeBannerLocked: boolean;
  maxUploadSizeMb: number;
  retentionDays: number;
}

interface StoreData {
  users: StoredUser[];
  assessments: Assessment[];
  batchJobs: BatchJob[];
  settings: PlatformSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'sitescan-store.json');

const DEFAULT_SETTINGS: PlatformSettings = {
  defaultThresholds: { ...DEFAULT_THRESHOLDS },
  autoIncludeDisclaimerInExports: true,
  demoModeBannerLocked: true,
  maxUploadSizeMb: 10,
  retentionDays: 90,
};

function createInitialAssessments(adminUser: StoredUser | undefined): Assessment[] {
  const actor = adminUser
    ? toPublicUser(adminUser)
    : {
        id: 'usr-system',
        email: 'system@sitescan.local',
        name: 'SiteScan Seed',
        role: 'admin' as const,
        title: 'Demo Seed',
        organization: 'SiteScan Local',
      };

  const now = Date.now();
  return SAMPLE_PAIRS.map((sample, idx) =>
    runDemoInference({
      id: `ASM-SEED-0${idx + 1}`,
      title: `${sample.name} — Baseline Scan`,
      sampleId: sample.id,
      sourceType: 'sample',
      disasterType: sample.disasterType,
      locationLabel: sample.locationLabel,
      width: sample.width,
      height: sample.height,
      georeferenced: sample.georeferenced,
      bounds: sample.bounds,
      preImageUrl: sample.preImageUrl,
      postImageUrl: sample.postImageUrl,
      postSynthesisType: sample.postSynthesisType,
      thresholds: { ...DEFAULT_THRESHOLDS },
      createdBy: actor,
      createdAt: new Date(now - (3 - idx) * 6 * 3600 * 1000).toISOString(),
    }),
  );
}

function createInitialBatchJobs(
  actor: { id: string; name: string },
  assessments: Assessment[],
): BatchJob[] {
  const created = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
  const findCount = (id: string) =>
    assessments.find((a) => a.id === id)?.summary.totalBuildings ?? 0;

  return [
    {
      id: 'BAT-SEED-01',
      name: 'Multi-Hazard Baseline Triage Queue',
      status: 'completed_with_errors',
      progress: 100,
      totalItems: 4,
      completedItems: 3,
      failedItems: 1,
      thresholds: { ...DEFAULT_THRESHOLDS },
      items: [
        {
          id: 'BI-01',
          pairName: 'Harborfront Residential Grid',
          disasterType: 'flood',
          sampleId: 'sample-coastal-flood',
          status: 'completed',
          progress: 100,
          retries: 0,
          errorMessage: null,
          assessmentId: 'ASM-SEED-01',
          buildingCount: findCount('ASM-SEED-01'),
          startedAt: created,
          finishedAt: created,
        },
        {
          id: 'BI-02',
          pairName: 'Central Civic Mid-Rise Block',
          disasterType: 'earthquake',
          sampleId: 'sample-urban-quake',
          status: 'completed',
          progress: 100,
          retries: 0,
          errorMessage: null,
          assessmentId: 'ASM-SEED-02',
          buildingCount: findCount('ASM-SEED-02'),
          startedAt: created,
          finishedAt: created,
        },
        {
          id: 'BI-03',
          pairName: 'Pine Ridge Wildland Interface',
          disasterType: 'wildfire',
          sampleId: 'sample-wildfire-ridge',
          status: 'completed',
          progress: 100,
          retries: 0,
          errorMessage: null,
          assessmentId: 'ASM-SEED-03',
          buildingCount: findCount('ASM-SEED-03'),
          startedAt: created,
          finishedAt: created,
        },
        {
          id: 'BI-04',
          pairName: 'Sector-09 Unregistered Pair (Validation Test)',
          disasterType: 'flood',
          sampleId: null,
          status: 'failed',
          progress: 0,
          retries: 0,
          errorMessage:
            'Pre-disaster (1376×768px) and post-disaster (1280×720px) image dimensions do not match.',
          assessmentId: null,
          buildingCount: null,
          startedAt: created,
          finishedAt: created,
        },
      ],
      createdBy: actor,
      createdAt: created,
      updatedAt: created,
    },
  ];
}

export class SiteScanStore {
  private data: StoreData;

  constructor() {
    this.data = this.loadOrInit();
  }

  private loadOrInit(): StoreData {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as StoreData;
        const seededUsers = createSeededDemoUsers();
        const users =
          Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : seededUsers;
        return {
          users,
          assessments: Array.isArray(parsed.assessments) ? parsed.assessments : [],
          batchJobs: Array.isArray(parsed.batchJobs) ? parsed.batchJobs : [],
          settings: parsed.settings ?? { ...DEFAULT_SETTINGS },
        };
      }
    } catch {
      // Fallback to fresh seed if JSON is unreadable
    }

    const users = createSeededDemoUsers();
    const admin = users.find((u) => u.role === 'admin') ?? users[0];
    const assessments = createInitialAssessments(admin);
    const batchJobs = createInitialBatchJobs(
      {
        id: admin?.id ?? 'usr-system',
        name: admin?.name ?? 'SiteScan Admin',
      },
      assessments,
    );
    const fresh: StoreData = {
      users,
      assessments,
      batchJobs,
      settings: { ...DEFAULT_SETTINGS },
    };
    this.data = fresh;
    this.save();
    return fresh;
  }

  save(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(this.data, null, 2), 'utf8');
  }

  getUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized);
  }

  getUserById(id: string): StoredUser | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  listAssessments(): Assessment[] {
    return [...this.data.assessments].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  getAssessmentById(id: string): Assessment | undefined {
    return this.data.assessments.find((a) => a.id === id);
  }

  addAssessment(assessment: Assessment): void {
    this.data.assessments.unshift(assessment);
    this.save();
  }

  deleteAssessment(id: string): boolean {
    const idx = this.data.assessments.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    this.data.assessments.splice(idx, 1);
    this.save();
    return true;
  }

  listBatchJobs(): BatchJob[] {
    return [...this.data.batchJobs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  getBatchJobById(id: string): BatchJob | undefined {
    return this.data.batchJobs.find((j) => j.id === id);
  }

  addBatchJob(job: BatchJob): void {
    this.data.batchJobs.unshift(job);
    this.save();
  }

  deleteBatchJob(id: string): boolean {
    const idx = this.data.batchJobs.findIndex((j) => j.id === id);
    if (idx === -1) return false;
    this.data.batchJobs.splice(idx, 1);
    this.save();
    return true;
  }

  getSettings(): PlatformSettings {
    return this.data.settings;
  }

  updateSettings(next: Partial<PlatformSettings>): PlatformSettings {
    this.data.settings = {
      ...this.data.settings,
      ...next,
      defaultThresholds: next.defaultThresholds
        ? { ...this.data.settings.defaultThresholds, ...next.defaultThresholds }
        : this.data.settings.defaultThresholds,
    };
    this.save();
    return this.data.settings;
  }

  counts(): { assessmentsCount: number; batchJobsCount: number } {
    return {
      assessmentsCount: this.data.assessments.length,
      batchJobsCount: this.data.batchJobs.length,
    };
  }
}
