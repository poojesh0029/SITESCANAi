import { useEffect, useState } from 'react';
import { FileCode, FileJson, FileSpreadsheet, Image as ImageIcon, Printer } from 'lucide-react';
import { DamageLabel } from '../components/DamageBadge';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { EmptyState, ErrorState, SkeletonCard } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/apiClient';
import { DAMAGE_ORDER, DAMAGE_SCALE, DISASTER_LABELS } from '../lib/damageScale';
import { exportAssessmentPngSnapshot, exportAssessmentServerFormat } from '../lib/exports';
import { PRIORITY_FORMULA_TEXT } from '../lib/priorityFormula';
import type { Assessment } from '../types/sitescan';

export function ReportsPage() {
  const { pushToast } = useToast();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyFormat, setBusyFormat] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ assessments: Assessment[] }>('/api/assessments');
      setAssessments(res.assessments);
      if (res.assessments.length > 0) setSelectedId((p) => p ?? res.assessments[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessments for reporting.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const active = assessments.find((a) => a.id === selectedId) ?? assessments[0] ?? null;

  const handleExport = async (fmt: 'png' | 'csv' | 'geojson' | 'json' | 'pdf') => {
    if (!active) return;
    if (fmt === 'pdf') {
      window.print();
      return;
    }
    setBusyFormat(fmt);
    try {
      if (fmt === 'png') {
        await exportAssessmentPngSnapshot(active);
      } else {
        await exportAssessmentServerFormat(active.id, fmt);
      }
      pushToast({
        title: `${fmt.toUpperCase()} downloaded`,
        description: `Report packet includes building data and verification disclaimer.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Download failed',
        description: err instanceof Error ? err.message : 'Could not export report.',
        variant: 'error',
      });
    } finally {
      setBusyFormat(null);
    }
  };

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const EXPORT_BUTTONS = [
    { key: 'png' as const, label: 'PNG Overlay', desc: 'Annotated image + legend', icon: ImageIcon },
    { key: 'csv' as const, label: 'CSV Table', desc: 'Building rows + scores', icon: FileSpreadsheet },
    { key: 'geojson' as const, label: 'GeoJSON', desc: 'Polygon feature collection', icon: FileCode },
    { key: 'json' as const, label: 'JSON Packet', desc: 'Full structured output', icon: FileJson },
    { key: 'pdf' as const, label: 'Printable PDF', desc: 'Browser print-to-PDF layout', icon: Printer },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4 no-print">
        <div>
          <p className="text-xs font-medium text-[var(--accent)]">Exportable Field Packets</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Reports &amp; Downloads
          </h1>
        </div>
        {assessments.length > 0 && (
          <select
            value={active?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select assessment to export"
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        )}
      </div>

      <DemoModeNotice compact className="no-print" />

      {loading ? (
        <SkeletonCard className="h-64" />
      ) : !active ? (
        <EmptyState
          title="No assessments available to export"
          description="Complete an assessment first to generate PNG, CSV, GeoJSON, JSON, or printable PDF reports."
        />
      ) : (
        <>
          {/* 5 Export Format Actions */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 no-print">
            {EXPORT_BUTTONS.map(({ key, label, desc, icon: Icon }) => (
              <button
                key={key}
                type="button"
                disabled={busyFormat !== null}
                onClick={() => void handleExport(key)}
                className="flex flex-col items-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]/60 disabled:opacity-60"
              >
                <Icon className="h-5 w-5 text-[var(--accent)]" />
                <span className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                  {busyFormat === key ? 'Preparing…' : label}
                </span>
                <span className="mt-0.5 text-xs text-[var(--text-muted)]">{desc}</span>
              </button>
            ))}
          </div>

          {/* Printable PDF Report Sheet */}
          <article className="space-y-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 print:border-none print:p-0">
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
              <div>
                <p className="text-xs font-semibold text-[var(--accent)]">
                  SiteScan Humanitarian Damage Report · {active.id}
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
                  {active.title}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {DISASTER_LABELS[active.disasterType]} · {active.locationLabel} ·{' '}
                  {active.georeferenced
                    ? 'Coordinate Space: EPSG:4326 (WGS84)'
                    : `Image-coordinate workspace (${active.width}×${active.height} px)`}
                </p>
              </div>
              <div className="text-right text-xs text-[var(--text-muted)]">
                <p className="font-semibold text-orange-700 dark:text-[#FF9F43]">
                  Mode: {active.mode === 'demo' ? 'Demo Mode' : 'Model Inference'}
                </p>
                <p className="mt-0.5 font-mono tabular-nums">
                  {new Date(active.createdAt).toLocaleString()}
                </p>
                <p className="mt-0.5">Prepared by {active.createdBy.name}</p>
              </div>
            </header>

            <div className="rounded-lg border border-[#FF9F43]/40 bg-[#FF9F43]/10 p-3.5 text-xs leading-relaxed text-[var(--text-primary)] print-break-inside-avoid">
              <strong>Important Verification Notice:</strong> {active.disclaimer}
            </div>

            {/* Severity Distribution Summary */}
            <section className="print-break-inside-avoid">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                1. Severity Distribution ({active.summary.totalBuildings} structures)
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                {DAMAGE_ORDER.map((k) => {
                  const meta = DAMAGE_SCALE[k];
                  return (
                    <div
                      key={k}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <DamageLabel damageClass={k} />
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                        {active.summary.counts[k]}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {active.summary.percentages[k]}%
                      </p>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${active.summary.percentages[k]}%`, backgroundColor: meta.hex }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Top Priority Sectors */}
            <section className="print-break-inside-avoid">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                2. Priority Sector Ranking
              </h3>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                {PRIORITY_FORMULA_TEXT}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Sector</th>
                      <th className="py-2 pr-4 font-medium">Tier</th>
                      <th className="py-2 pr-4 text-right font-medium">Buildings</th>
                      <th className="py-2 pr-4 text-right font-medium">Major</th>
                      <th className="py-2 pr-4 text-right font-medium">Destroyed</th>
                      <th className="py-2 text-right font-medium">Normalized Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {active.zones.slice(0, 6).map((z) => (
                      <tr key={z.zoneId}>
                        <td className="py-2 pr-4 font-mono text-[var(--text-primary)]">{z.zoneLabel}</td>
                        <td className="py-2 pr-4 font-medium text-[var(--text-primary)]">{z.priorityTier}</td>
                        <td className="py-2 pr-4 text-right font-mono tabular-nums">{z.totalBuildings}</td>
                        <td className="py-2 pr-4 text-right font-mono tabular-nums">{z.counts['major-damage']}</td>
                        <td className="py-2 pr-4 text-right font-mono tabular-nums">{z.counts.destroyed}</td>
                        <td className="py-2 text-right font-mono font-semibold tabular-nums">{z.normalizedScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Building Data Preview */}
            <section>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                3. Building Inventory Sample (showing first 15 of {active.buildings.length})
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">ID</th>
                      <th className="py-2 pr-4 font-medium">Damage Class</th>
                      <th className="py-2 pr-4 font-medium">Sector</th>
                      <th className="py-2 pr-4 text-right font-medium">Confidence</th>
                      <th className="py-2 pr-4 font-medium">Reliability</th>
                      <th className="py-2 text-right font-medium">Centroid (px)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {active.buildings.slice(0, 15).map((b) => (
                      <tr key={b.id}>
                        <td className="py-2 pr-4 font-mono">{b.id}</td>
                        <td className="py-2 pr-4">
                          <DamageLabel damageClass={b.damageClass} compact />
                        </td>
                        <td className="py-2 pr-4 font-mono">{b.zoneLabel}</td>
                        <td className="py-2 pr-4 text-right font-mono tabular-nums">
                          {Math.round(b.confidence * 100)}%
                        </td>
                        <td className="py-2 pr-4">{b.reliability}</td>
                        <td className="py-2 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {b.centroidPx[0]}, {b.centroidPx[1]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </article>
        </>
      )}
    </div>
  );
}
