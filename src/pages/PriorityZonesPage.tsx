import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, ExternalLink } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { EmptyState, ErrorState, SkeletonTable } from '../components/StateViews';
import { apiFetch } from '../lib/apiClient';
import { DISASTER_LABELS } from '../lib/damageScale';
import {
  PRIORITY_FORMULA_TEXT,
  PRIORITY_NORMALIZATION_TEXT,
  PRIORITY_TIERS,
} from '../lib/priorityFormula';
import type { Assessment } from '../types/sitescan';

const TIER_COLORS = {
  Critical: '#EF4444',
  Elevated: '#FF9F43',
  Monitor: '#EAB308',
  Baseline: '#22C55E',
};

export function PriorityZonesPage() {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ assessments: Assessment[] }>('/api/assessments');
      setAssessments(res.assessments);
      if (res.assessments.length > 0) {
        setSelectedId((prev) => prev ?? res.assessments[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load priority zones.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const active = assessments.find((a) => a.id === selectedId) ?? assessments[0] ?? null;

  const chartData = useMemo(
    () =>
      (active?.zones ?? []).slice(0, 8).map((z) => ({
        zone: z.zoneLabel.replace('Sector ', ''),
        score: z.normalizedScore,
        tier: z.priorityTier,
        raw: z.rawWeightedScore,
      })),
    [active],
  );

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <p className="text-xs font-medium text-[var(--accent)]">Transparent Sector Ranking</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Priority Zones
          </h1>
        </div>
        {assessments.length > 0 && (
          <select
            value={active?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select assessment for zone ranking"
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({DISASTER_LABELS[a.disasterType]})
              </option>
            ))}
          </select>
        )}
      </div>

      <DemoModeNotice compact />

      {/* Explicit transparent scoring formula card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Calculator className="h-4 w-4 text-[var(--accent)]" />
          <span>Scoring Formula (Auditable &amp; Configurable)</span>
        </div>
        <div className="mt-3 space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 font-mono text-xs text-[var(--text-primary)]">
          <p>{PRIORITY_FORMULA_TEXT}</p>
          <p className="text-[var(--text-secondary)]">{PRIORITY_NORMALIZATION_TEXT}</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PRIORITY_TIERS.map((t) => (
            <div key={t.tier} className="text-xs">
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: t.color }} aria-hidden="true" />
                <span>{t.tier}</span>
                <span className="font-mono font-normal text-[var(--text-muted)]">({t.range})</span>
              </div>
              <p className="mt-1 text-[var(--text-secondary)]">{t.guidance}</p>
            </div>
          ))}
        </div>
      </section>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : !active ? (
        <EmptyState
          title="No priority zones calculated"
          description="Run an assessment to partition satellite imagery into ranked response sectors."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Chart */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Top Sector Comparison
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Grid: {active.thresholds.gridCols} × {active.thresholds.gridRows} sectors
            </p>
            <div className="mt-4 h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border-subtle)' }} tickLine={false} />
                  <YAxis type="category" dataKey="zone" width={40} tick={{ fill: 'var(--text-primary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="score" name="Normalized Score" radius={[0, 5, 5, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.zone} fill={TIER_COLORS[entry.tier]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Ranking Table */}
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-7">
            <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                All Ranked Sectors ({active.zones.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Rank</th>
                    <th className="px-4 py-2.5 font-medium">Sector</th>
                    <th className="px-4 py-2.5 font-medium">Tier</th>
                    <th className="px-4 py-2.5 text-right font-medium">Bldgs</th>
                    <th className="px-4 py-2.5 text-right font-medium">Maj / Dest</th>
                    <th className="px-4 py-2.5 text-right font-medium">Raw</th>
                    <th className="px-4 py-2.5 text-right font-medium">Score</th>
                    <th className="px-4 py-2.5 text-right font-medium">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {active.zones.map((z, idx) => (
                    <tr key={z.zoneId} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-muted)]">
                        #{idx + 1}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-medium text-[var(--text-primary)]">
                        {z.zoneLabel}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                          <span
                            className="h-2 w-2 rounded-sm"
                            style={{ backgroundColor: TIER_COLORS[z.priorityTier] }}
                            aria-hidden="true"
                          />
                          {z.priorityTier}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {z.totalBuildings}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {z.counts['major-damage']} / {z.counts.destroyed}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {z.rawWeightedScore.toFixed(1)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {z.normalizedScore}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          to={`/map?id=${encodeURIComponent(active.id)}&zone=${encodeURIComponent(z.zoneId)}`}
                          className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                        >
                          View
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
