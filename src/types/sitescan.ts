export type UserRole = 'admin' | 'coordinator';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title: string;
  organization: string;
}

export type DamageClass = 'no-damage' | 'minor-damage' | 'major-damage' | 'destroyed';

export type ReliabilityTier = 'High' | 'Moderate' | 'Review Recommended';

export type DisasterType = 'flood' | 'earthquake' | 'wildfire' | 'hurricane' | 'other';

export interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface SamplePair {
  id: string;
  name: string;
  disasterType: DisasterType;
  locationLabel: string;
  description: string;
  capturedPre: string;
  capturedPost: string;
  width: number;
  height: number;
  georeferenced: boolean;
  bounds: GeoBounds | null;
  preImageUrl: string;
  postImageUrl: string;
  /** Identifies whether post imagery uses aligned pixel synthesis over the pre orthophoto for demo review */
  postSynthesisType: 'flood' | 'earthquake' | 'wildfire';
  sensor: string;
  gsdMeters: number;
  buildingCountHint: number;
}

export interface AssessmentThresholds {
  detectionConfidence: number; // 0.1 - 0.95
  damageConfidence: number; // 0.1 - 0.95
  minBuildingAreaPx: number; // 100 - 2000
  gridCols: number; // 2 - 8
  gridRows: number; // 2 - 8
}

export interface BuildingPolygon {
  id: string;
  /** Pixel coordinates [x, y][] with origin at top-left (0,0) -> (width, height) */
  polygon: [number, number][];
  /** Optional WGS84 polygon [lng, lat][] ONLY when assessment is truly georeferenced */
  geoPolygon: [number, number][] | null;
  centroidPx: [number, number];
  damageClass: DamageClass;
  confidence: number; // 0..1
  localizationConfidence: number; // 0..1
  reliability: ReliabilityTier;
  areaPx: number;
  areaSqM: number | null;
  zoneId: string;
  zoneLabel: string;
  notes: string;
}

export interface ZoneRanking {
  zoneId: string;
  zoneLabel: string;
  row: number;
  col: number;
  boundsPx: { x0: number; y0: number; x1: number; y1: number };
  totalBuildings: number;
  counts: Record<DamageClass, number>;
  avgConfidence: number;
  rawWeightedScore: number;
  normalizedScore: number; // 0..100
  priorityTier: 'Critical' | 'Elevated' | 'Monitor' | 'Baseline';
}

export interface AssessmentSummary {
  totalBuildings: number;
  counts: Record<DamageClass, number>;
  percentages: Record<DamageClass, number>;
  avgConfidence: number;
  lowReliabilityCount: number;
  severeRatio: number; // (major + destroyed) / total
  topZoneLabel: string;
  topZoneScore: number;
}

export interface Assessment {
  id: string;
  title: string;
  sampleId: string | null;
  sourceType: 'sample' | 'upload' | 'batch';
  disasterType: DisasterType;
  locationLabel: string;
  mode: 'demo' | 'model';
  modelVersion: string;
  width: number;
  height: number;
  georeferenced: boolean;
  bounds: GeoBounds | null;
  preImageUrl: string;
  postImageUrl: string;
  postSynthesisType: 'flood' | 'earthquake' | 'wildfire' | 'none';
  thresholds: AssessmentThresholds;
  buildings: BuildingPolygon[];
  zones: ZoneRanking[];
  summary: AssessmentSummary;
  disclaimer: string;
  createdBy: { id: string; name: string; role: UserRole };
  createdAt: string;
}

export type BatchJobStatus = 'queued' | 'running' | 'paused' | 'completed' | 'completed_with_errors' | 'failed';
export type BatchItemStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'skipped';

export interface BatchItem {
  id: string;
  pairName: string;
  disasterType: DisasterType;
  sampleId: string | null;
  status: BatchItemStatus;
  progress: number;
  retries: number;
  errorMessage: string | null;
  assessmentId: string | null;
  buildingCount: number | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface BatchJob {
  id: string;
  name: string;
  status: BatchJobStatus;
  progress: number;
  totalItems: number;
  completedItems: number;
  failedItems: number;
  thresholds: AssessmentThresholds;
  items: BatchItem[];
  createdBy: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface ModelMetricsResponse {
  mode: 'demo' | 'model';
  evaluated: boolean;
  statusLabel: string;
  modelArchitecture: string;
  dataset: string;
  weightsLoaded: boolean;
  weightsPath: string | null;
  message: string;
  overall: {
    xview2Score: number | null;
    localizationF1: number | null;
    damageMacroF1: number | null;
    meanIoU: number | null;
    eceCalibration: number | null;
  };
  perClassF1: Record<DamageClass, number | null>;
  perDisaster: Array<{
    disasterType: DisasterType;
    label: string;
    sampleCount: number | null;
    localizationF1: number | null;
    damageMacroF1: number | null;
    status: string;
  }>;
  confusionMatrix: {
    labels: DamageClass[];
    values: number[][] | null;
  };
  crossDisasterAnalysis: Array<{
    trainSet: string;
    testSet: string;
    domainShiftRisk: 'High' | 'Moderate' | 'Low';
    notes: string;
  }>;
  evaluationCommand: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  mode: 'demo' | 'model';
  weightsLoaded: boolean;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    engine: string;
    status: 'connected';
    assessmentsCount: number;
    batchJobsCount: number;
  };
  auth: {
    demoAccountsEnabled: boolean;
    tokenExpiryMinutes: number;
  };
}
