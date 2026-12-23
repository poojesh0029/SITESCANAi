import type {
  Assessment,
  AssessmentSummary,
  AssessmentThresholds,
  AuthUser,
  BuildingPolygon,
  DamageClass,
  DisasterType,
  GeoBounds,
  ReliabilityTier,
  ZoneRanking,
} from '../src/types/sitescan.ts';

export const DISCLAIMER_TEXT =
  'Decision-support only — SiteScan does not replace ground verification. Demo Mode outputs are illustrative and have not been validated by a field-deployed model.';

export const DEFAULT_THRESHOLDS: AssessmentThresholds = {
  detectionConfidence: 0.45,
  damageConfidence: 0.4,
  minBuildingAreaPx: 450,
  gridCols: 4,
  gridRows: 3,
};

export const DAMAGE_WEIGHTS: Record<DamageClass, number> = {
  'no-damage': 0,
  'minor-damage': 1,
  'major-damage': 3,
  destroyed: 6,
};

interface SeedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  cls: DamageClass;
  conf: number;
  locConf: number;
  note: string;
}

/** Deterministic building footprints aligned directly to visible roofs in the 1376x768 coastal orthophoto */
function getCoastalFootprints(): SeedRect[] {
  const rects: SeedRect[] = [];
  const blocksX = [
    [40, 88, 134, 180], // left col
    [270, 318, 362, 408], // col 2
    [492, 538, 582, 628], // col 3
    [714, 760, 804, 848], // col 4
    [934, 982], // harbor edge
  ];
  const bandsY = [
    [28, 72],
    [172, 232, 304],
    [438, 502, 558],
    [664, 712],
  ];

  let idx = 0;
  for (let bi = 0; bi < blocksX.length; bi++) {
    for (let bj = 0; bj < bandsY.length; bj++) {
      for (let xi = 0; xi < blocksX[bi].length; xi++) {
        const x = blocksX[bi][xi];
        for (let yi = 0; yi < bandsY[bj].length; yi++) {
          const y = bandsY[bj][yi];
          // Skip harbor water zone
          if (x > 1030 && y > 130) continue;
          // Space evenly across residential blocks for crisp non-overlapping inspection (~48-54 buildings)
          if ((xi + yi + bi + bj) % 3 !== 0) {
            idx++;
            continue;
          }
          const nearHarbor = x >= 790;
          const lowerHarbor = nearHarbor && y >= 300;
          let cls: DamageClass = 'no-damage';
          let conf = 0.86;
          let locConf = 0.91;
          let note = 'Rooftop intact; no debris or standing surge visible.';

          if (lowerHarbor && idx % 2 === 0) {
            cls = 'destroyed';
            conf = 0.84 - (idx % 5) * 0.03;
            locConf = 0.88;
            note = 'Severe coastal surge displacement and roof collapse pattern.';
          } else if (nearHarbor && idx % 2 === 1) {
            cls = 'major-damage';
            conf = 0.72 - (idx % 4) * 0.04;
            locConf = 0.82;
            note = 'Standing water intrusion bordering primary structural footprint.';
          } else if ((x >= 520 && y >= 430) || idx % 5 === 0) {
            cls = 'minor-damage';
            conf = 0.64 - (idx % 4) * 0.05;
            locConf = 0.76;
            note = 'Minor pooling and localized debris along roofline margin.';
          } else if (idx % 7 === 0) {
            cls = 'major-damage';
            conf = 0.56;
            locConf = 0.71;
            note = 'Partial roof occlusion; manual aerial check recommended.';
          } else {
            conf = 0.78 + ((idx * 13) % 18) * 0.01;
            locConf = 0.85 + ((idx * 7) % 12) * 0.01;
          }

          rects.push({
            x,
            y,
            w: 32 + (idx % 2) * 4,
            h: 40 + (idx % 2) * 6,
            cls,
            conf: Number(Math.min(0.96, Math.max(0.42, conf)).toFixed(2)),
            locConf: Number(Math.min(0.97, Math.max(0.5, locConf)).toFixed(2)),
            note,
          });
          idx++;
        }
      }
    }
  }
  return rects;
}

/** Deterministic building footprints aligned directly to the 1376x768 urban mid-rise orthophoto (plaza left clear) */
function getUrbanFootprints(): SeedRect[] {
  const candidates: Array<[number, number, number, number, DamageClass, number, string]> = [
    // Upper row blocks
    [14, 102, 92, 118, 'no-damage', 0.91, 'Roof HVAC and parapet geometry unchanged.'],
    [118, 104, 108, 110, 'minor-damage', 0.68, 'Minor surface dust and corner facade spalling suspected.'],
    [14, 240, 96, 104, 'no-damage', 0.88, 'Structural footprint aligned with pre-event baseline.'],
    [122, 244, 104, 102, 'no-damage', 0.84, 'Intact concrete roof slab.'],

    [300, 102, 146, 128, 'major-damage', 0.77, 'Asymmetric parapet offset and rooftop debris field.'],
    [458, 102, 86, 128, 'destroyed', 0.89, 'Major pancake collapse signature across footprint.'],
    [300, 246, 134, 102, 'major-damage', 0.73, 'Structural tilt and courtyard rubble accumulation.'],
    [456, 246, 90, 102, 'minor-damage', 0.61, 'Localized crack shadowing; field verification advised.'],

    [594, 102, 106, 128, 'destroyed', 0.86, 'Total roof loss and street-side debris spillover.'],
    [710, 102, 74, 128, 'major-damage', 0.71, 'Partial upper-story collapse along south facade.'],
    [592, 246, 104, 102, 'minor-damage', 0.54, 'Moderate occlusion from adjacent dust plume.'],
    [708, 246, 76, 102, 'no-damage', 0.82, 'No visible displacement on primary roof deck.'],

    [830, 104, 100, 124, 'no-damage', 0.89, 'Roof geometry consistent across pre/post pair.'],
    [942, 104, 136, 124, 'major-damage', 0.66, 'Courtyard debris detected along east wing.'],
    [832, 244, 102, 104, 'no-damage', 0.87, 'No structural anomalies detected.'],
    [946, 244, 130, 104, 'minor-damage', 0.64, 'Surface dust deposits along rooftop perimeter.'],

    [1160, 106, 100, 244, 'no-damage', 0.92, 'Commercial roof slab intact.'],
    [1272, 106, 92, 118, 'no-damage', 0.85, 'Stable roofline.'],
    [1272, 242, 92, 106, 'minor-damage', 0.59, 'Minor parapet debris flagged for secondary review.'],

    // Lower row blocks (note central park square ~584..788, 502..698 intentionally has NO polygons!)
    [14, 422, 86, 92, 'no-damage', 0.86, 'Intact residential mid-rise.'],
    [112, 422, 110, 92, 'minor-damage', 0.62, 'Possible window/facade debris on north alley.'],
    [14, 528, 92, 168, 'no-damage', 0.83, 'Intact wing structure.'],
    [118, 528, 104, 168, 'no-damage', 0.87, 'Unchanged footprint.'],

    [300, 424, 140, 88, 'major-damage', 0.76, 'Heavy debris shadow adjacent to avenue crossing.'],
    [452, 424, 96, 88, 'destroyed', 0.82, 'High debris density obscuring primary roof grid.'],
    [300, 524, 124, 92, 'minor-damage', 0.65, 'Low-confidence facade spalling detected.'],
    [438, 524, 112, 92, 'major-damage', 0.69, 'Corner collapse signature near park boundary.'],
    [300, 626, 142, 74, 'no-damage', 0.81, 'Roof deck coherent.'],
    [454, 626, 94, 74, 'minor-damage', 0.52, 'Low-confidence shadow artifact — inspect visually.'],

    // Small twin buildings immediately above the central park
    [590, 424, 94, 68, 'major-damage', 0.74, 'Roofline deformation facing main avenue.'],
    [698, 424, 86, 68, 'minor-damage', 0.63, 'Minor surface disturbance.'],

    // East of central park
    [828, 424, 118, 86, 'no-damage', 0.88, 'Intact mid-rise block.'],
    [958, 424, 114, 86, 'no-damage', 0.9, 'Consistent roof reflectivity.'],
    [828, 524, 122, 174, 'no-damage', 0.86, 'Stable L-shaped complex.'],
    [964, 524, 108, 174, 'minor-damage', 0.67, 'Minor corner damage flag.'],

    [1160, 426, 106, 268, 'no-damage', 0.91, 'Intact commercial tower block.'],
    [1278, 426, 86, 126, 'no-damage', 0.84, 'No damage indicators.'],
    [1278, 566, 86, 128, 'no-damage', 0.85, 'Intact roof deck.'],
  ];

  return candidates.map(([x, y, w, h, cls, conf, note]) => ({
    x,
    y,
    w,
    h,
    cls,
    conf,
    locConf: Number(Math.min(0.96, conf + 0.08).toFixed(2)),
    note,
  }));
}

/** Deterministic building footprints aligned along residential streets below the pine ridge */
function getWildfireFootprints(): SeedRect[] {
  const homes: Array<[number, number, number, number, DamageClass, number, string]> = [
    // Upper ridge edge (wildland-urban interface — highest severity)
    [244, 112, 46, 36, 'destroyed', 0.87, 'Complete structure loss along forest interface.'],
    [320, 130, 48, 38, 'destroyed', 0.84, 'Charred footprint and ash plume deposit.'],
    [376, 168, 48, 38, 'destroyed', 0.82, 'High-intensity radiant heat exposure from ridge.'],
    [418, 224, 48, 40, 'major-damage', 0.76, 'Partial roof ignition scar visible.'],
    [464, 278, 50, 40, 'destroyed', 0.86, 'Foundation outline remaining in ash scar.'],
    [522, 326, 52, 42, 'major-damage', 0.74, 'Severe thermal scorching along east eaves.'],
    [578, 376, 52, 40, 'major-damage', 0.72, 'Ember-ignition damage pattern along ridge setback.'],
    [634, 410, 52, 40, 'destroyed', 0.88, 'Collapsed roof structure in burn perimeter.'],
    [694, 444, 52, 42, 'major-damage', 0.69, 'Half-structure scorch signature.'],
    [776, 476, 52, 40, 'destroyed', 0.85, 'Total loss adjacent to dry brush corridor.'],
    [834, 502, 54, 40, 'destroyed', 0.81, 'Charred foundation footprint.'],
    [894, 514, 52, 42, 'major-damage', 0.73, 'Partial roof failure and ash cover.'],
    [958, 526, 54, 42, 'major-damage', 0.68, 'Radiant damage on uphill slope exposure.'],
    [1014, 540, 52, 42, 'minor-damage', 0.59, 'Smoke soot deposition; roof frame appears intact.'],
    [1078, 558, 52, 42, 'minor-damage', 0.55, 'Uncertain thermal damage — ground review advised.'],
    [1188, 608, 56, 44, 'no-damage', 0.82, 'Defensible space preserved structure.'],

    // Mid-slope row
    [154, 206, 48, 38, 'major-damage', 0.66, 'Moderate radiant scorching on north roof plane.'],
    [224, 240, 48, 38, 'minor-damage', 0.63, 'Ash accumulation on shingle roof.'],
    [294, 278, 48, 38, 'minor-damage', 0.61, 'Light exterior debris; roofline aligned.'],
    [340, 326, 50, 40, 'no-damage', 0.84, 'No visible structural damage.'],
    [388, 384, 50, 42, 'minor-damage', 0.58, 'Spot soot staining; low confidence.'],
    [438, 424, 52, 40, 'no-damage', 0.86, 'Roof intact.'],
    [496, 468, 50, 40, 'no-damage', 0.85, 'Intact residential footprint.'],
    [556, 506, 50, 42, 'minor-damage', 0.64, 'Possible ember damage near garage edge.'],
    [618, 536, 52, 42, 'no-damage', 0.83, 'Preserved structure.'],
    [682, 568, 52, 44, 'minor-damage', 0.57, 'Smoke haze obscures detail; verify locally.'],
    [746, 594, 52, 42, 'no-damage', 0.84, 'Intact shingle roof.'],
    [810, 616, 52, 42, 'no-damage', 0.87, 'No thermal change detected.'],
    [872, 628, 54, 42, 'no-damage', 0.86, 'Intact roofline.'],
    [934, 646, 54, 42, 'no-damage', 0.89, 'Outside active burn scar.'],
    [996, 658, 54, 44, 'no-damage', 0.88, 'Intact residential parcel.'],

    // Lower protected neighborhood
    [134, 444, 52, 42, 'no-damage', 0.91, 'Unimpacted parcel well inside road buffer.'],
    [252, 512, 54, 42, 'no-damage', 0.9, 'No damage indicators.'],
    [372, 588, 56, 44, 'no-damage', 0.89, 'Structure intact.'],
  ];

  return homes.map(([x, y, w, h, cls, conf, note]) => ({
    x,
    y,
    w,
    h,
    cls,
    conf,
    locConf: Number(Math.min(0.95, conf + 0.06).toFixed(2)),
    note,
  }));
}

/** Deterministic fallback footprints for user-uploaded imagery matching exact pixel dimensions */
function getUploadedFootprints(width: number, height: number, seed: number): SeedRect[] {
  const cols = 6;
  const rows = 4;
  const cellW = width / cols;
  const cellH = height / rows;
  const results: SeedRect[] = [];
  const classes: DamageClass[] = ['no-damage', 'no-damage', 'minor-damage', 'major-damage', 'destroyed'];
  let n = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hVal = Math.abs(Math.sin((seed + 1) * (r * 31 + c * 17 + 7)) * 10000);
      const frac = hVal - Math.floor(hVal);
      if (frac < 0.14) continue;
      const w = Math.max(24, Math.round(cellW * (0.34 + (frac % 0.18))));
      const h = Math.max(24, Math.round(cellH * (0.34 + ((frac * 3) % 0.18))));
      const x = Math.round(c * cellW + (cellW - w) * (0.3 + ((frac * 7) % 0.4)));
      const y = Math.round(r * cellH + (cellH - h) * (0.3 + ((frac * 5) % 0.4)));
      const cls = classes[Math.floor((frac * 100) % classes.length)];
      const conf = Number((0.46 + ((frac * 43) % 44) / 100).toFixed(2));
      results.push({
        x: Math.max(4, Math.min(width - w - 4, x)),
        y: Math.max(4, Math.min(height - h - 4, y)),
        w,
        h,
        cls,
        conf,
        locConf: Number(Math.min(0.95, conf + 0.09).toFixed(2)),
        note: 'Demo Mode footprint generated across uploaded pixel bounds. Run real model inference for accurate detections.',
      });
      n++;
    }
  }
  return results.slice(0, Math.max(12, n));
}

function getReliability(confidence: number): ReliabilityTier {
  if (confidence >= 0.78) return 'High';
  if (confidence >= 0.6) return 'Moderate';
  return 'Review Recommended';
}

function computeZoneLabel(row: number, col: number): string {
  const letter = String.fromCharCode(65 + row);
  return `Sector ${letter}${col + 1}`;
}

function pixelToGeo(
  x: number,
  y: number,
  width: number,
  height: number,
  bounds: GeoBounds,
): [number, number] {
  const lng = bounds.west + (x / width) * (bounds.east - bounds.west);
  const lat = bounds.north - (y / height) * (bounds.north - bounds.south);
  return [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
}

function approximateSqMeters(areaPx: number, width: number, height: number, bounds: GeoBounds): number {
  const avgLatRad = ((bounds.north + bounds.south) / 2) * (Math.PI / 180);
  const totalWidthM = Math.abs(bounds.east - bounds.west) * 111320 * Math.cos(avgLatRad);
  const totalHeightM = Math.abs(bounds.north - bounds.south) * 110540;
  const pxAreaSqM = (totalWidthM / width) * (totalHeightM / height);
  return Math.round(areaPx * pxAreaSqM);
}

export function buildZonesAndSummary(
  buildings: BuildingPolygon[],
  width: number,
  height: number,
  thresholds: AssessmentThresholds,
): { zones: ZoneRanking[]; summary: AssessmentSummary } {
  const cols = Math.max(2, Math.min(8, thresholds.gridCols || 4));
  const rows = Math.max(2, Math.min(8, thresholds.gridRows || 3));
  const cellW = width / cols;
  const cellH = height / rows;

  const zoneMap = new Map<string, ZoneRanking>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const zoneId = `Z-${r}-${c}`;
      zoneMap.set(zoneId, {
        zoneId,
        zoneLabel: computeZoneLabel(r, c),
        row: r,
        col: c,
        boundsPx: {
          x0: Math.round(c * cellW),
          y0: Math.round(r * cellH),
          x1: Math.round((c + 1) * cellW),
          y1: Math.round((r + 1) * cellH),
        },
        totalBuildings: 0,
        counts: {
          'no-damage': 0,
          'minor-damage': 0,
          'major-damage': 0,
          destroyed: 0,
        },
        avgConfidence: 0,
        rawWeightedScore: 0,
        normalizedScore: 0,
        priorityTier: 'Baseline',
      });
    }
  }

  const confSums = new Map<string, number>();
  for (const b of buildings) {
    const z = zoneMap.get(b.zoneId);
    if (!z) continue;
    z.totalBuildings += 1;
    z.counts[b.damageClass] += 1;
    confSums.set(b.zoneId, (confSums.get(b.zoneId) ?? 0) + b.confidence);
  }

  let maxRaw = 0;
  for (const z of zoneMap.values()) {
    if (z.totalBuildings > 0) {
      z.avgConfidence = Number(((confSums.get(z.zoneId) ?? 0) / z.totalBuildings).toFixed(2));
      const base =
        z.counts['no-damage'] * DAMAGE_WEIGHTS['no-damage'] +
        z.counts['minor-damage'] * DAMAGE_WEIGHTS['minor-damage'] +
        z.counts['major-damage'] * DAMAGE_WEIGHTS['major-damage'] +
        z.counts.destroyed * DAMAGE_WEIGHTS.destroyed;
      const confidenceFactor = 0.7 + 0.3 * z.avgConfidence;
      z.rawWeightedScore = Number((base * confidenceFactor).toFixed(2));
      if (z.rawWeightedScore > maxRaw) maxRaw = z.rawWeightedScore;
    }
  }

  const zones = Array.from(zoneMap.values()).map((z) => {
    const normalized = maxRaw > 0 ? Math.round((z.rawWeightedScore / maxRaw) * 100) : 0;
    let priorityTier: ZoneRanking['priorityTier'] = 'Baseline';
    if (normalized >= 70) priorityTier = 'Critical';
    else if (normalized >= 40) priorityTier = 'Elevated';
    else if (normalized > 0) priorityTier = 'Monitor';
    return {
      ...z,
      normalizedScore: normalized,
      priorityTier,
    };
  });

  zones.sort((a, b) => b.normalizedScore - a.normalizedScore || b.rawWeightedScore - a.rawWeightedScore);

  const counts: Record<DamageClass, number> = {
    'no-damage': 0,
    'minor-damage': 0,
    'major-damage': 0,
    destroyed: 0,
  };
  let confTotal = 0;
  let lowRel = 0;
  for (const b of buildings) {
    counts[b.damageClass] += 1;
    confTotal += b.confidence;
    if (b.reliability === 'Review Recommended') lowRel += 1;
  }
  const total = buildings.length;
  const pct = (v: number) => (total > 0 ? Number(((v / total) * 100).toFixed(1)) : 0);
  const topZone = zones[0];

  const summary: AssessmentSummary = {
    totalBuildings: total,
    counts,
    percentages: {
      'no-damage': pct(counts['no-damage']),
      'minor-damage': pct(counts['minor-damage']),
      'major-damage': pct(counts['major-damage']),
      destroyed: pct(counts.destroyed),
    },
    avgConfidence: total > 0 ? Number((confTotal / total).toFixed(2)) : 0,
    lowReliabilityCount: lowRel,
    severeRatio: total > 0 ? Number(((counts['major-damage'] + counts.destroyed) / total).toFixed(3)) : 0,
    topZoneLabel: topZone && topZone.totalBuildings > 0 ? topZone.zoneLabel : 'None',
    topZoneScore: topZone ? topZone.normalizedScore : 0,
  };

  return { zones, summary };
}

export interface RunDemoInferenceInput {
  id: string;
  title: string;
  sampleId: string | null;
  sourceType: 'sample' | 'upload' | 'batch';
  disasterType: DisasterType;
  locationLabel: string;
  width: number;
  height: number;
  georeferenced: boolean;
  bounds: GeoBounds | null;
  preImageUrl: string;
  postImageUrl: string;
  postSynthesisType: 'flood' | 'earthquake' | 'wildfire' | 'none';
  thresholds: AssessmentThresholds;
  createdBy: AuthUser;
  createdAt?: string;
}

export function runDemoInference(input: RunDemoInferenceInput): Assessment {
  const { width, height, thresholds, bounds, georeferenced } = input;
  let baseRects: SeedRect[];
  if (input.sampleId === 'sample-coastal-flood') {
    baseRects = getCoastalFootprints();
  } else if (input.sampleId === 'sample-urban-quake') {
    baseRects = getUrbanFootprints();
  } else if (input.sampleId === 'sample-wildfire-ridge') {
    baseRects = getWildfireFootprints();
  } else {
    const seed = input.title.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 13);
    baseRects = getUploadedFootprints(width, height, seed);
  }

  const cols = Math.max(2, Math.min(8, thresholds.gridCols || 4));
  const rows = Math.max(2, Math.min(8, thresholds.gridRows || 3));
  const cellW = width / cols;
  const cellH = height / rows;

  const buildings: BuildingPolygon[] = [];
  let seq = 1;
  for (const r of baseRects) {
    const areaPx = r.w * r.h;
    if (areaPx < thresholds.minBuildingAreaPx) continue;
    if (r.locConf < thresholds.detectionConfidence) continue;
    if (r.conf < thresholds.damageConfidence) continue;

    const poly: [number, number][] = [
      [r.x, r.y],
      [r.x + r.w, r.y],
      [r.x + r.w, r.y + r.h],
      [r.x, r.y + r.h],
    ];
    const cx = Math.round(r.x + r.w / 2);
    const cy = Math.round(r.y + r.h / 2);
    const col = Math.min(cols - 1, Math.max(0, Math.floor(cx / cellW)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(cy / cellH)));
    const zoneId = `Z-${row}-${col}`;

    const geoPolygon =
      georeferenced && bounds
        ? poly.map(([px, py]) => pixelToGeo(px, py, width, height, bounds))
        : null;

    buildings.push({
      id: `BLD-${String(seq).padStart(3, '0')}`,
      polygon: poly,
      geoPolygon,
      centroidPx: [cx, cy],
      damageClass: r.cls,
      confidence: r.conf,
      localizationConfidence: r.locConf,
      reliability: getReliability(r.conf),
      areaPx,
      areaSqM: georeferenced && bounds ? approximateSqMeters(areaPx, width, height, bounds) : null,
      zoneId,
      zoneLabel: computeZoneLabel(row, col),
      notes: r.note,
    });
    seq++;
  }

  const { zones, summary } = buildZonesAndSummary(buildings, width, height, thresholds);

  return {
    id: input.id,
    title: input.title,
    sampleId: input.sampleId,
    sourceType: input.sourceType,
    disasterType: input.disasterType,
    locationLabel: input.locationLabel,
    mode: 'demo',
    modelVersion: 'Demo Mode (Siamese ResNet34 U-Net weights not loaded)',
    width,
    height,
    georeferenced: Boolean(georeferenced && bounds),
    bounds: georeferenced && bounds ? bounds : null,
    preImageUrl: input.preImageUrl,
    postImageUrl: input.postImageUrl,
    postSynthesisType: input.postSynthesisType,
    thresholds,
    buildings,
    zones,
    summary,
    disclaimer: DISCLAIMER_TEXT,
    createdBy: {
      id: input.createdBy.id,
      name: input.createdBy.name,
      role: input.createdBy.role,
    },
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}
