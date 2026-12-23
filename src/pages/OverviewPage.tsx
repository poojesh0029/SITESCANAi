import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Clock,
  Cpu,
  Map as MapIcon,
  PlusSquare,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { DamageLabel } from '../components/DamageBadge';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { SatelliteWorkspace } from '../components/SatelliteWorkspace';
import { EmptyState, ErrorState, SkeletonCard } from '../components/StateViews';
import { apiFetch } from '../lib/apiClient';
import { DAMAGE_ORDER, DAMAGE_SCALE, DISASTER_LABELS } from '../lib/damageScale';
import type { Assessment, BatchJob, DamageClass } from '../types/sitescan';

export function OverviewPage() {
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, bRes] = await Promise.all([
        apiFetch<{ assessments: Assessment[] }>('/api/assessments'),
        apiFetch<{ jobs: BatchJob[] }>('/api/batch/jobs'),
      ]);
      setAssessments(aRes.assessments);
      setJobs(bRes.jobs);
      if (aRes.assessments.length > 0 && !activeId) {
        setActiveId(aRes.assessments[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(() => {
    const counts: Record<DamageClass, number> = {
      'no-damage': 0,
      'minor-damage': 0,
      'major-damage': 0,
      destroyed: 0,
    };
    let buildings = 0;
    let reviewCount = 0;
    for (const a of assessments) {
      buildings += a.summary.totalBuildings;
      reviewCount += a.summary.lowReliabilityCount;
      for (const k of DAMAGE_ORDER) counts[k] += a.summary.counts[k];
    }
    const severe = counts['major-damage'] + counts.destroyed;
    return { counts, buildings, severe, reviewCount };
  }, [assessments]);

  const donutData = useMemo(
    () =>
      DAMAGE_ORDER.map((cls) => ({
        name: DAMAGE_SCALE[cls].label,
        value: totals.counts[cls],
        color: DAMAGE_SCALE[cls].hex,
      })),
    [totals],
  );

  const activeAssessment =
    assessments.find((a) => a.id === activeId) ?? assessments[0] ?? null;

  const zoneChartData = useMemo(() => {
    if (!activeAssessment) return [];
    return activeAssessment.zones.slice(0, 6).map((z) => ({
      sector: z.zoneLabel.replace('Sector ', ''),
      score: z.normalizedScore,
      color:
        z.priorityTier === 'Critical'
          ? '#EF4444'
          : z.priorityTier === 'Elevated'
            ? '#FF9F43'
            : z.priorityTier === 'Monitor'
              ? '#EAB308'
              : '#22C55E',
    }));
  }, [activeAssessment]);

  const recentBuildings = useMemo(() => {
    if (!activeAssessment) return [];
    return [...activeAssessment.buildings]
      .sort((a, b) => DAMAGE_SCALE[b.damageClass].weight - DAMAGE_SCALE[a.damageClass].weight)
      .slice(0, 6);
  }, [activeAssessment]);

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      {/* Hero Section */}
      <section className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium text-[var(--accent)]">Disaster Intelligence Overview</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Humanitarian Damage Triage Workspace
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
            Review recent pre/post satellite scans, inspect priority response sectors, and track batch assessments across coastal, urban, and wildfire benchmarks.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            to="/map"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <MapIcon className="h-4 w-4 text-[var(--accent)]" />
            Open Full Map
          </Link>
          <Link
            to="/assess"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <PlusSquare className="h-4 w-4" />
            New Assessment
          </Link>
        </div>
      </section>

      <DemoModeNotice compact />

      {/* 4-column Animated KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
                <span>Assessed Structures</span>
                <Building2 className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <p className="mt-3 font-display text-3xl font-semibold text-[var(--text-primary)]">
                <AnimatedNumber value={totals.buildings} />
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Across {assessments.length} Demo Mode {assessments.length === 1 ? 'scan' : 'scans'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
                <span>Major or Destroyed</span>
                <TriangleAlert className="h-4 w-4 text-[#EF4444]" />
              </div>
              <p className="mt-3 font-display text-3xl font-semibold text-[var(--text-primary)]">
                <AnimatedNumber value={totals.severe} />
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                {totals.buildings > 0
                  ? `${((totals.severe / totals.buildings) * 100).toFixed(1)}% of scanned footprints`
                  : 'No footprints scanned'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
                <span>Flagged for Review</span>
                <ShieldAlert className="h-4 w-4 text-[#FF9F43]" />
              </div>
              <p className="mt-3 font-display text-3xl font-semibold text-[var(--text-primary)]">
                <AnimatedNumber value={totals.reviewCount} />
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Confidence below 60% threshold
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
                <span>Model Reliability</span>
                <Cpu className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
              <p className="mt-3 font-display text-xl font-semibold text-[var(--text-primary)]">
                Not yet evaluated
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                <Link to="/model" className="text-[var(--accent)] hover:underline">
                  View evaluation status →
                </Link>
              </p>
            </div>
          </>
        )}
      </section>

      {!loading && assessments.length === 0 ? (
        <EmptyState
          title="No assessments yet"
          description="Select a sample satellite image pair or upload your own matching pre/post images to begin."
          action={
            <Link
              to="/assess"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]"
            >
              Start First Assessment
            </Link>
          }
        />
      ) : (
        <>
          {/* Large Interactive Satellite Workspace */}
          {activeAssessment && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                    Active Incident Scene
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {activeAssessment.locationLabel} · {DISASTER_LABELS[activeAssessment.disasterType]} ·{' '}
                    {activeAssessment.summary.totalBuildings} detected footprints
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {assessments.slice(0, 3).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setActiveId(a.id)}
                      className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeAssessment.id === a.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {DISASTER_LABELS[a.disasterType]}
                    </button>
                  ))}
                </div>
              </div>

              <SatelliteWorkspace assessment={activeAssessment} heightClass="h-[460px]" />
            </section>
          )}

          {/* Charts row: Damage Distribution Donut + Priority Zone Comparison */}
          <section className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Damage Severity Distribution
                </h2>
                <Link
                  to="/analysis"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Details
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="mt-4 h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: '8px',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] pt-3">
                {DAMAGE_ORDER.map((cls) => (
                  <div key={cls} className="flex items-center justify-between text-xs">
                    <DamageLabel damageClass={cls} compact />
                    <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                      {totals.counts[cls]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Priority Zone Analysis
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Top ranked sectors in {activeAssessment?.title ?? 'active scan'} (normalized 0–100)
                  </p>
                </div>
                <Link
                  to="/zones"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Formula & Ranking
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="mt-4 h-[270px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={zoneChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <XAxis
                      dataKey="sector"
                      tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                      axisLine={{ stroke: 'var(--border-subtle)' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--bg-elevated)', opacity: 0.6 }}
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: '8px',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="score" name="Priority Score" radius={[5, 5, 0, 0]}>
                      {zoneChartData.map((entry) => (
                        <Cell key={entry.sector} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Bottom row: Recent Building Assessments + Assessment Activity Timeline */}
          <section className="grid gap-5 lg:grid-cols-12">
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Priority Building Findings
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/map')}
                  className="text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Inspect on map
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-xs text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Building</th>
                      <th className="px-4 py-2.5 font-medium">Severity</th>
                      <th className="px-4 py-2.5 font-medium">Sector</th>
                      <th className="px-4 py-2.5 text-right font-medium">Confidence</th>
                      <th className="px-4 py-2.5 font-medium">Reliability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {recentBuildings.map((b) => (
                      <tr
                        key={b.id}
                        className="transition-colors hover:bg-[var(--bg-elevated)]/50"
                      >
                        <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-primary)]">
                          {b.id}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <DamageLabel damageClass={b.damageClass} compact />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                          {b.zoneLabel}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--text-primary)]">
                          {Math.round(b.confidence * 100)}%
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                          {b.reliability}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Assessment Activity Timeline
                </h2>
                <Link to="/batch" className="text-xs font-medium text-[var(--accent)] hover:underline">
                  Batch Queue
                </Link>
              </div>
              <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                {assessments.slice(0, 4).map((a) => (
                  <div key={a.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {a.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {DISASTER_LABELS[a.disasterType]} · {a.summary.totalBuildings} buildings ·{' '}
                        {new Date(a.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
                {jobs.slice(0, 1).map((j) => (
                  <div key={j.id} className="flex items-start gap-3 py-3 last:pb-0">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        Batch: {j.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {j.completedItems}/{j.totalItems} completed · {j.failedItems} failed
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
