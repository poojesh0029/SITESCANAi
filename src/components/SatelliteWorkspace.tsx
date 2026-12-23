import { useEffect, useState } from 'react';
import { Download, Globe, Grid, Layers, ScanLine, ShieldAlert, X } from 'lucide-react';
import type { Assessment, BuildingPolygon, DamageClass } from '../types/sitescan';
import { DAMAGE_ORDER, DAMAGE_SCALE } from '../lib/damageScale';
import { exportAssessmentPngSnapshot } from '../lib/exports';
import { getAlignedPostRasterUrl } from '../lib/postRaster';
import { useToast } from '../context/ToastContext';
import { DamageLabel } from './DamageBadge';
import { SatelliteMap } from './SatelliteMap';
import { SwipeCompare } from './SwipeCompare';

type ViewMode = 'overlay' | 'swipe' | 'split' | 'pre' | 'post';

interface SatelliteWorkspaceProps {
  assessment: Assessment;
  highlightZoneId?: string | null;
  heightClass?: string;
  compact?: boolean;
}

const VIEW_MODES: Array<{ key: ViewMode; label: string }> = [
  { key: 'overlay', label: 'Overlay' },
  { key: 'swipe', label: 'Swipe' },
  { key: 'split', label: 'Side by Side' },
  { key: 'pre', label: 'Pre' },
  { key: 'post', label: 'Post' },
];

export function SatelliteWorkspace({
  assessment,
  highlightZoneId = null,
  heightClass = 'h-[500px]',
  compact = false,
}: SatelliteWorkspaceProps) {
  const { pushToast } = useToast();
  const [viewMode, setViewMode] = useState<ViewMode>('overlay');
  const [postUrl, setPostUrl] = useState<string>(assessment.postImageUrl);
  const [polygonOpacity, setPolygonOpacity] = useState(0.42);
  const [showZones, setShowZones] = useState(false);
  const [activeSeverities, setActiveSeverities] = useState<Set<DamageClass>>(
    () => new Set(DAMAGE_ORDER),
  );
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingPolygon | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    setSelectedBuilding(null);
    void getAlignedPostRasterUrl(assessment).then((url) => {
      if (active) setPostUrl(url);
    });
    return () => {
      active = false;
    };
  }, [assessment]);

  const toggleSeverity = (cls: DamageClass) => {
    setActiveSeverities((prev) => {
      const next = new Set(prev);
      if (next.has(cls)) {
        if (next.size > 1) next.delete(cls);
      } else {
        next.add(cls);
      }
      return next;
    });
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      await exportAssessmentPngSnapshot(assessment);
      pushToast({ title: 'PNG overlay exported', description: 'Includes legend and verification disclaimer.', variant: 'success' });
    } catch {
      pushToast({ title: 'Export failed', description: 'Could not render overlay snapshot.', variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const showPolygons = viewMode === 'overlay' || viewMode === 'swipe';
  const activeImageUrl = viewMode === 'pre' ? assessment.preImageUrl : postUrl;

  return (
    <div className="space-y-3">
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented View Mode Control */}
          <div
            role="tablist"
            aria-label="Satellite imagery comparison mode"
            className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
          >
            {VIEW_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={viewMode === m.key}
                onClick={() => setViewMode(m.key)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === m.key
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Coordinate Space Honesty Label */}
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            {assessment.georeferenced ? (
              <>
                <Globe className="h-3.5 w-3.5 text-emerald-500" />
                <span>Georeferenced (EPSG:4326)</span>
              </>
            ) : (
              <>
                <ScanLine className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>
                  Image-coordinate workspace ({assessment.width}×{assessment.height} px)
                </span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {viewMode === 'overlay' && (
            <>
              <label className="hidden items-center gap-2 text-xs text-[var(--text-muted)] xl:flex">
                <Layers className="h-3.5 w-3.5" />
                <span>Opacity</span>
                <input
                  type="range"
                  min={0.15}
                  max={0.8}
                  step={0.05}
                  value={polygonOpacity}
                  onChange={(e) => setPolygonOpacity(Number(e.target.value))}
                  aria-label="Damage overlay polygon opacity"
                  className="w-20 cursor-pointer accent-[#36D6F5]"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowZones((z) => !z)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  showZones
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
                Sector Grid
              </button>
            </>
          )}

          {!compact && (
            <button
              type="button"
              onClick={() => void handleExportPng()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Rendering…' : 'PNG Snapshot'}
            </button>
          )}
        </div>
      </div>

      {/* Main Viewport + Building Detail Panel */}
      <div className={`grid gap-4 ${selectedBuilding ? 'xl:grid-cols-12' : 'grid-cols-1'}`}>
        <div className={selectedBuilding ? 'xl:col-span-8' : ''}>
          {viewMode === 'swipe' ? (
            <SwipeCompare
              preUrl={assessment.preImageUrl}
              postUrl={postUrl}
              width={assessment.width}
              height={assessment.height}
              showPolygons={true}
              buildings={assessment.buildings}
              activeSeverities={activeSeverities}
              onSelectBuilding={(b) => setSelectedBuilding(b)}
              heightClass={heightClass}
            />
          ) : viewMode === 'split' ? (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Pre-Disaster Baseline
                </p>
                <SatelliteMap
                  assessment={assessment}
                  imageUrl={assessment.preImageUrl}
                  showPolygons={false}
                  showZones={showZones}
                  polygonOpacity={polygonOpacity}
                  activeSeverities={activeSeverities}
                  selectedBuildingId={selectedBuilding?.id ?? null}
                  highlightZoneId={highlightZoneId}
                  onSelectBuilding={setSelectedBuilding}
                  heightClass={heightClass}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Post-Disaster Assessment Overlay
                </p>
                <SatelliteMap
                  assessment={assessment}
                  imageUrl={postUrl}
                  showPolygons={true}
                  showZones={showZones}
                  polygonOpacity={polygonOpacity}
                  activeSeverities={activeSeverities}
                  selectedBuildingId={selectedBuilding?.id ?? null}
                  highlightZoneId={highlightZoneId}
                  onSelectBuilding={setSelectedBuilding}
                  heightClass={heightClass}
                />
              </div>
            </div>
          ) : (
            <SatelliteMap
              assessment={assessment}
              imageUrl={activeImageUrl}
              showPolygons={showPolygons}
              showZones={showZones}
              polygonOpacity={polygonOpacity}
              activeSeverities={activeSeverities}
              selectedBuildingId={selectedBuilding?.id ?? null}
              highlightZoneId={highlightZoneId}
              onSelectBuilding={setSelectedBuilding}
              heightClass={heightClass}
            />
          )}
        </div>

        {/* Clickable Building Detail Panel */}
        {selectedBuilding && (
          <aside className="flex flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 xl:col-span-4 animate-page-in">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <p className="font-mono text-xs text-[var(--accent)]">{selectedBuilding.id}</p>
                <h3 className="mt-1 text-base font-semibold text-[var(--text-primary)]">
                  <DamageLabel damageClass={selectedBuilding.damageClass} />
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBuilding(null)}
                aria-label="Close building details"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Classification Confidence</dt>
                <dd className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {Math.round(selectedBuilding.confidence * 100)}%
                </dd>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(selectedBuilding.confidence * 100)}%`,
                    backgroundColor: DAMAGE_SCALE[selectedBuilding.damageClass].hex,
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <dt className="text-[var(--text-muted)]">Localization Confidence</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  {Math.round(selectedBuilding.localizationConfidence * 100)}%
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Reliability Indicator</dt>
                <dd
                  className={`font-semibold ${
                    selectedBuilding.reliability === 'High'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : selectedBuilding.reliability === 'Moderate'
                        ? 'text-amber-600 dark:text-yellow-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {selectedBuilding.reliability}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Priority Sector</dt>
                <dd className="font-mono text-[var(--text-primary)]">{selectedBuilding.zoneLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Footprint Area</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  {selectedBuilding.areaSqM != null
                    ? `${selectedBuilding.areaSqM.toLocaleString()} m²`
                    : `${selectedBuilding.areaPx.toLocaleString()} px²`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-muted)]">
                  {assessment.georeferenced ? 'Centroid (WGS84)' : 'Centroid (pixels)'}
                </dt>
                <dd className="font-mono text-xs tabular-nums text-[var(--text-primary)]">
                  {assessment.georeferenced && selectedBuilding.geoPolygon
                    ? `${selectedBuilding.geoPolygon[0][1].toFixed(4)}°, ${selectedBuilding.geoPolygon[0][0].toFixed(4)}°`
                    : `x:${selectedBuilding.centroidPx[0]}, y:${selectedBuilding.centroidPx[1]}`}
                </dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Assessment Notes</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {selectedBuilding.notes}
              </p>
            </div>

            <div className="mt-auto pt-4">
              <div className="flex items-start gap-2 rounded-lg border border-[#FF9F43]/25 bg-[#FF9F43]/8 p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF9F43]" />
                <span>
                  {assessment.mode === 'demo' ? 'Demo Mode estimate.' : 'Model prediction.'} Confirm on the ground before structural condemnation.
                </span>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Interactive Severity Legend & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-[var(--text-muted)]">
            Filter Severity:
          </span>
          {DAMAGE_ORDER.map((cls) => {
            const meta = DAMAGE_SCALE[cls];
            const Icon = meta.icon;
            const active = activeSeverities.has(cls);
            return (
              <button
                key={cls}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSeverity(cls)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-transparent bg-transparent text-[var(--text-muted)] opacity-55 hover:opacity-85'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: meta.hex }} />
                <span>{meta.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  {assessment.summary.counts[cls]}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          Click any polygon to inspect confidence and reliability
        </span>
      </div>
    </div>
  );
}
