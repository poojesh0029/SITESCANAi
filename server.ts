import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import { z } from 'zod';
import {
  DEMO_MODE,
  TOKEN_EXPIRY_MINUTES,
  createRequireAuth,
  requireRole,
  signToken,
  toPublicUser,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { BatchRunner } from './server/batchRunner.ts';
import { DEFAULT_THRESHOLDS, DISCLAIMER_TEXT, runDemoInference } from './server/demoInference.ts';
import {
  validateDataUrlImage,
  validateMatchingDimensions,
  validateOptionalBounds,
} from './server/imageValidation.ts';
import { SAMPLE_PAIRS, getSampleById } from './server/samples.ts';
import { SiteScanStore } from './server/store.ts';
import type { ModelMetricsResponse } from './src/types/sitescan.ts';

dotenv.config();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const STARTED_AT = Date.now();
const app = express();
const store = new SiteScanStore();
const batchRunner = new BatchRunner(store);
const requireAuth = createRequireAuth((id) => store.getUserById(id));

app.use(express.json({ limit: '28mb' }));

// Reject overly broad cross-origin access; preview & same-origin only
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const thresholdsSchema = z.object({
  detectionConfidence: z.number().min(0.1).max(0.95).default(DEFAULT_THRESHOLDS.detectionConfidence),
  damageConfidence: z.number().min(0.1).max(0.95).default(DEFAULT_THRESHOLDS.damageConfidence),
  minBuildingAreaPx: z.number().int().min(100).max(5000).default(DEFAULT_THRESHOLDS.minBuildingAreaPx),
  gridCols: z.number().int().min(2).max(8).default(DEFAULT_THRESHOLDS.gridCols),
  gridRows: z.number().int().min(2).max(8).default(DEFAULT_THRESHOLDS.gridRows),
});

const predictSchema = z.object({
  title: z.string().trim().min(2, 'Provide a descriptive assessment title.').max(120),
  sampleId: z.string().optional().nullable(),
  disasterType: z.enum(['flood', 'earthquake', 'wildfire', 'hurricane', 'other']).default('flood'),
  locationLabel: z.string().trim().max(140).optional(),
  preImageDataUrl: z.string().optional(),
  postImageDataUrl: z.string().optional(),
  bounds: z.unknown().optional().nullable(),
  thresholds: thresholdsSchema.default(DEFAULT_THRESHOLDS),
});

const batchSchema = z.object({
  name: z.string().trim().min(2, 'Provide a batch queue name.').max(120),
  sampleIds: z.array(z.string()).min(1, 'Select at least one image pair.').max(12),
  includeFailureTest: z.boolean().optional().default(false),
  thresholds: thresholdsSchema.default(DEFAULT_THRESHOLDS),
});

const settingsSchema = z.object({
  defaultThresholds: thresholdsSchema.optional(),
  autoIncludeDisclaimerInExports: z.boolean().optional(),
  maxUploadSizeMb: z.number().int().min(1).max(50).optional(),
  retentionDays: z.number().int().min(7).max(365).optional(),
});

// ---- Public health endpoint ----
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SiteScan API',
    mode: 'demo',
    weightsLoaded: false,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    timestamp: new Date().toISOString(),
    database: {
      engine: 'Local Persistent Store (SQLite/PostgreSQL schema parity)',
      status: 'connected',
      ...store.counts(),
    },
    auth: {
      demoAccountsEnabled: DEMO_MODE,
      tokenExpiryMinutes: TOKEN_EXPIRY_MINUTES,
    },
  });
});

// ---- Auth endpoints ----
app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid login payload.' });
    return;
  }
  const user = store.getUserByEmail(parsed.data.email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const publicUser = toPublicUser(user);
  const { token, expiresAt } = signToken(publicUser);
  res.json({ token, expiresAt, user: publicUser });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// ---- Sample datasets ----
app.get('/api/samples', requireAuth, (_req, res) => {
  res.json({ samples: SAMPLE_PAIRS, mode: 'demo' });
});

// ---- Model metrics (strictly honest in Demo Mode) ----
app.get('/api/model/metrics', requireAuth, (_req, res) => {
  const response: ModelMetricsResponse = {
    mode: 'demo',
    evaluated: false,
    statusLabel: 'Not yet evaluated',
    modelArchitecture: 'Siamese ResNet34 U-Net (xView2 dual-head)',
    dataset: 'xBD (xView2) — 22,068 satellite image pairs across 19 events',
    weightsLoaded: false,
    weightsPath: process.env.MODEL_WEIGHTS_PATH || null,
    message:
      'No trained PyTorch checkpoint is loaded in this runtime environment. All metrics are withheld rather than fabricated. Run ml/evaluate.py against an xBD test split to populate verified scores.',
    overall: {
      xview2Score: null,
      localizationF1: null,
      damageMacroF1: null,
      meanIoU: null,
      eceCalibration: null,
    },
    perClassF1: {
      'no-damage': null,
      'minor-damage': null,
      'major-damage': null,
      destroyed: null,
    },
    perDisaster: [
      {
        disasterType: 'flood',
        label: 'Flooding',
        sampleCount: null,
        localizationF1: null,
        damageMacroF1: null,
        status: 'Not yet evaluated',
      },
      {
        disasterType: 'earthquake',
        label: 'Earthquake',
        sampleCount: null,
        localizationF1: null,
        damageMacroF1: null,
        status: 'Not yet evaluated',
      },
      {
        disasterType: 'wildfire',
        label: 'Wildfire',
        sampleCount: null,
        localizationF1: null,
        damageMacroF1: null,
        status: 'Not yet evaluated',
      },
      {
        disasterType: 'hurricane',
        label: 'Hurricane / Wind',
        sampleCount: null,
        localizationF1: null,
        damageMacroF1: null,
        status: 'Not yet evaluated',
      },
    ],
    confusionMatrix: {
      labels: ['no-damage', 'minor-damage', 'major-damage', 'destroyed'],
      values: null,
    },
    crossDisasterAnalysis: [
      {
        trainSet: 'Urban Earthquakes',
        testSet: 'Coastal Floods',
        domainShiftRisk: 'High',
        notes:
          'Structural collapse produces sharp debris edges whereas water inundation often leaves intact roofs surrounded by turbid water.',
      },
      {
        trainSet: 'Wildfire Scars',
        testSet: 'Hurricane Wind Damage',
        domainShiftRisk: 'High',
        notes:
          'Thermal ash contrast fails to generalize to lifted roofs, fallen timber, and blue-tarp coverings without fine-tuning.',
      },
      {
        trainSet: 'Low-Density Suburbs',
        testSet: 'Dense Mid-Rise Urban Cores',
        domainShiftRisk: 'Moderate',
        notes:
          'Off-nadir facade lean and dense cast shadows increase false positives on narrow urban street canyons.',
      },
    ],
    evaluationCommand:
      'python ml/evaluate.py --weights checkpoints/siamese_resnet34_best.pt --data-dir /data/xbd/test --out data/eval_metrics.json',
  };
  res.json(response);
});

// ---- Assessments ----
app.get('/api/assessments', requireAuth, (_req, res) => {
  res.json({ assessments: store.listAssessments() });
});

app.get('/api/assessments/:id', requireAuth, (req, res) => {
  const assessment = store.getAssessmentById(String(req.params.id));
  if (!assessment) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }
  res.json({ assessment });
});

app.post('/api/assessments/predict', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = predictSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid assessment input.' });
    return;
  }
  const input = parsed.data;
  const user = req.user!;

  try {
    let bounds = null;
    if (input.bounds) {
      bounds = validateOptionalBounds(input.bounds);
    }

    if (input.sampleId) {
      const sample = getSampleById(input.sampleId);
      if (!sample) {
        res.status(404).json({ error: 'Selected sample pair was not found.' });
        return;
      }
      const assessment = runDemoInference({
        id: `ASM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        title: input.title,
        sampleId: sample.id,
        sourceType: 'sample',
        disasterType: sample.disasterType,
        locationLabel: input.locationLabel?.trim() || sample.locationLabel,
        width: sample.width,
        height: sample.height,
        georeferenced: Boolean(bounds ?? sample.georeferenced),
        bounds: bounds ?? sample.bounds,
        preImageUrl: sample.preImageUrl,
        postImageUrl: sample.postImageUrl,
        postSynthesisType: sample.postSynthesisType,
        thresholds: input.thresholds,
        createdBy: user,
      });
      store.addAssessment(assessment);
      res.status(201).json({ assessment });
      return;
    }

    if (!input.preImageDataUrl || !input.postImageDataUrl) {
      res.status(400).json({
        error: 'Upload both a pre-disaster and a post-disaster image, or choose a bundled sample pair.',
      });
      return;
    }

    const pre = validateDataUrlImage(input.preImageDataUrl, 'Pre-disaster');
    const post = validateDataUrlImage(input.postImageDataUrl, 'Post-disaster');
    validateMatchingDimensions(pre, post);

    const assessment = runDemoInference({
      id: `ASM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      title: input.title,
      sampleId: null,
      sourceType: 'upload',
      disasterType: input.disasterType,
      locationLabel:
        input.locationLabel?.trim() ||
        (bounds
          ? 'Georeferenced Upload (User Bounds)'
          : `Uploaded Pair — Image Coordinates (${pre.width}×${pre.height}px)`),
      width: pre.width,
      height: pre.height,
      georeferenced: Boolean(bounds),
      bounds,
      preImageUrl: input.preImageDataUrl,
      postImageUrl: input.postImageDataUrl,
      postSynthesisType: 'none',
      thresholds: input.thresholds,
      createdBy: user,
    });
    store.addAssessment(assessment);
    res.status(201).json({ assessment });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to process image pair.' });
  }
});

app.delete('/api/assessments/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = store.getAssessmentById(id);
  if (!existing) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.createdBy.id !== req.user!.id) {
    res.status(403).json({ error: 'Only administrators or the assessment creator can delete it.' });
    return;
  }
  store.deleteAssessment(id);
  res.json({ ok: true });
});

// ---- Reports export ----
function csvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

app.get('/api/reports/:id/export/:format', requireAuth, (req, res) => {
  const assessment = store.getAssessmentById(String(req.params.id));
  if (!assessment) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }
  const format = String(req.params.format).toLowerCase();
  const safeName = assessment.id.replace(/[^a-zA-Z0-9_-]/g, '');

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="sitescan-${safeName}.json"`);
    res.send(
      JSON.stringify(
        {
          disclaimer: DISCLAIMER_TEXT,
          coordinateSystem: assessment.georeferenced ? 'EPSG:4326 (WGS84)' : 'IMAGE_PIXEL_COORDINATES',
          exportedAt: new Date().toISOString(),
          assessment,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (format === 'csv') {
    const header = [
      'assessment_id',
      'mode',
      'building_id',
      'zone_label',
      'damage_class',
      'confidence',
      'reliability',
      'centroid_x_px',
      'centroid_y_px',
      'area_px',
      'area_sq_m',
      'notes',
      'disclaimer',
    ];
    const rows = assessment.buildings.map((b) =>
      [
        assessment.id,
        assessment.mode,
        b.id,
        b.zoneLabel,
        b.damageClass,
        b.confidence,
        b.reliability,
        b.centroidPx[0],
        b.centroidPx[1],
        b.areaPx,
        b.areaSqM ?? '',
        b.notes,
        DISCLAIMER_TEXT,
      ]
        .map(csvCell)
        .join(','),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="sitescan-${safeName}.csv"`);
    res.send([header.join(','), ...rows].join('\n'));
    return;
  }

  if (format === 'geojson') {
    const features = assessment.buildings.map((b) => {
      const coords =
        assessment.georeferenced && b.geoPolygon
          ? [...b.geoPolygon, b.geoPolygon[0]]
          : [...b.polygon, b.polygon[0]];
      return {
        type: 'Feature',
        properties: {
          id: b.id,
          assessmentId: assessment.id,
          damageClass: b.damageClass,
          confidence: b.confidence,
          reliability: b.reliability,
          zoneLabel: b.zoneLabel,
          areaPx: b.areaPx,
          areaSqM: b.areaSqM,
          mode: assessment.mode,
          notes: b.notes,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [coords],
        },
      };
    });
    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="sitescan-${safeName}.geojson"`);
    res.send(
      JSON.stringify(
        {
          type: 'FeatureCollection',
          metadata: {
            assessmentId: assessment.id,
            title: assessment.title,
            mode: assessment.mode,
            georeferenced: assessment.georeferenced,
            coordinateSpace: assessment.georeferenced
              ? 'EPSG:4326 (WGS84 longitude, latitude)'
              : `Image pixel coordinates (${assessment.width}x${assessment.height}px, origin top-left)`,
            disclaimer: DISCLAIMER_TEXT,
          },
          features,
        },
        null,
        2,
      ),
    );
    return;
  }

  res.status(400).json({ error: 'Unsupported export format. Use csv, geojson, or json.' });
});

// ---- Batch queue endpoints ----
app.get('/api/batch/jobs', requireAuth, (_req, res) => {
  res.json({ jobs: store.listBatchJobs() });
});

app.get('/api/batch/jobs/:id', requireAuth, (req, res) => {
  const job = store.getBatchJobById(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'Batch job not found.' });
    return;
  }
  res.json({ job });
});

app.post('/api/batch/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = batchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid batch payload.' });
    return;
  }
  const job = batchRunner.createJob({
    name: parsed.data.name,
    sampleIds: parsed.data.sampleIds,
    includeFailureTest: parsed.data.includeFailureTest,
    thresholds: parsed.data.thresholds,
    user: req.user!,
  });
  res.status(201).json({ job });
});

app.post('/api/batch/jobs/:id/pause', requireAuth, (req, res) => {
  const job = batchRunner.pauseJob(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'Batch job not found.' });
    return;
  }
  res.json({ job });
});

app.post('/api/batch/jobs/:id/resume', requireAuth, (req: AuthenticatedRequest, res) => {
  const job = batchRunner.resumeJob(String(req.params.id), req.user!);
  if (!job) {
    res.status(404).json({ error: 'Batch job not found.' });
    return;
  }
  res.json({ job });
});

app.post('/api/batch/jobs/:id/retry', requireAuth, (req: AuthenticatedRequest, res) => {
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : undefined;
  const job = batchRunner.retryFailed(String(req.params.id), itemId, req.user!);
  if (!job) {
    res.status(404).json({ error: 'Batch job not found.' });
    return;
  }
  res.json({ job });
});

app.delete('/api/batch/jobs/:id', requireAuth, (req, res) => {
  const id = String(req.params.id);
  batchRunner.cancelTimer(id);
  if (!store.deleteBatchJob(id)) {
    res.status(404).json({ error: 'Batch job not found.' });
    return;
  }
  res.json({ ok: true });
});

// ---- Settings endpoints ----
app.get('/api/settings', requireAuth, (_req, res) => {
  res.json({ settings: store.getSettings() });
});

app.put('/api/settings', requireAuth, requireRole('admin'), (req, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings update.' });
    return;
  }
  const updated = store.updateSettings(parsed.data);
  res.json({ settings: updated });
});

// Unknown API routes return clean JSON 404
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distAssets = path.resolve(distDir, 'src/assets');
    if (fs.existsSync(distAssets)) {
      app.use('/src/assets', express.static(distAssets));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiteScan server listening on http://localhost:${PORT} (mode: demo)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SiteScan server:', err);
  process.exit(1);
});
