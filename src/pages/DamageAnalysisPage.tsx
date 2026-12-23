import { useEffect, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DamageLabel } from '../components/DamageBadge';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { EmptyState, ErrorState, SkeletonTable } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/apiClient';
import { DAMAGE_ORDER, DAMAGE_SCALE, DISASTER_LABELS } from '../lib/damageScale';
import type { Assessment, DamageClass } from '../types/sitescan';

export function DamageAnalysisPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<DamageClass | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Assessment | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ assessments: Assessment[] }>('/api/assessments');
      setAssessments(res.assessments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analysis records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const scopedAssessments = useMemo(
    () => (selectedId === 'all' ? assessments : assessments.filter((a) => a.id === selectedId)),
    [assessments, selectedId],
  );

  const distributionData = useMemo(() => {
    const counts: Record<DamageClass, number> = {
      'no-damage': 0,
      'minor-damage': 0,
      'major-damage': 0,
      destroyed: 0,
    };
    for (const a of scopedAssessments) {
      for (const k of DAMAGE_ORDER) counts[k] += a.summary.counts[k];
    }
    return DAMAGE_ORDER.map((k) => ({
      name: DAMAGE_SCALE[k].label,
      count: counts[k],
      color: DAMAGE_SCALE[k].hex,
    }));
  }, [scopedAssessments]);

  const disasterComparisonData = useMemo(() => {
    const map = new Map<string, Record<string, string | number>>();
    for (const a of assessments) {
      const label = DISASTER_LABELS[a.disasterType];
      const existing = map.get(label) ?? {
        disaster: label,
        'no-damage': 0,
        'minor-damage': 0,
        'major-damage': 0,
        destroyed: 0,
      };
      for (const k of DAMAGE_ORDER) {
        existing[k] = Number(existing[k]) + a.summary.counts[k];
      }
      map.set(label, existing);
    }
    return Array.from(map.values());
  }, [assessments]);

  const timelineData = useMemo(
    () =>
      [...assessments]
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((a) => ({
          date: new Date(a.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          name: a.title,
          buildings: a.summary.totalBuildings,
          severe: a.summary.counts['major-damage'] + a.summary.counts.destroyed,
        })),
    [assessments],
  );

  const buildingRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedAssessments
      .flatMap((a) =>
        a.buildings.map((b) => ({ ...b, assessmentTitle: a.title, assessmentId: a.id })),
      )
      .filter((row) => {
        if (severityFilter !== 'all' && row.damageClass !== severityFilter) return false;
        if (!q) return true;
        return (
          row.id.toLowerCase().includes(q) ||
          row.zoneLabel.toLowerCase().includes(q) ||
          row.assessmentTitle.toLowerCase().includes(q) ||
          row.reliability.toLowerCase().includes(q)
        );
      })
      .slice(0, 120);
  }, [scopedAssessments, severityFilter, searchQuery]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/assessments/${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' });
      pushToast({ title: 'Assessment deleted', description: deleteTarget.title, variant: 'success' });
      if (selectedId === deleteTarget.id) setSelectedId('all');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete assessment.',
        variant: 'error',
      });
    }
  };

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const tooltipStyle = {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-strong)',
    borderRadius: '8px',
    color: 'var(--text-primary)',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <p className="text-xs font-medium text-[var(--accent)]">Quantitative Breakdown</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Damage Analysis
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Scope charts to assessment"
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="all">All Assessments ({assessments.length})</option>
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
          {selectedId !== 'all' && (user?.role === 'admin' || assessments.find((a) => a.id === selectedId)?.createdBy.id === user?.id) && (
            <button
              type="button"
              onClick={() => setDeleteTarget(assessments.find((a) => a.id === selectedId) ?? null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Scan
            </button>
          )}
        </div>
      </div>

      <DemoModeNotice compact />

      {loading ? (
        <SkeletonTable rows={6} />
      ) : assessments.length === 0 ? (
        <EmptyState
          title="No damage records yet"
          description="Run an assessment first to visualize severity distributions and disaster-type comparisons."
        />
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Building Damage Distribution Bar */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Building Damage Distribution
              </h2>
              <div className="mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distributionData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border-subtle)' }} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Buildings" radius={[6, 6, 0, 0]}>
                      {distributionData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Damage Severity Donut */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Severity Share
              </h2>
              <div className="mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={94}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {distributionData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Disaster Type Comparison */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Disaster Type Comparison
              </h2>
              <div className="mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={disasterComparisonData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <XAxis dataKey="disaster" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border-subtle)' }} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    {DAMAGE_ORDER.map((k) => (
                      <Bar
                        key={k}
                        dataKey={k}
                        stackId="a"
                        name={DAMAGE_SCALE[k].label}
                        fill={DAMAGE_SCALE[k].hex}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Activity Timeline */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Assessment Activity Timeline
              </h2>
              <div className="mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timelineData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border-subtle)' }} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="buildings" name="Total Buildings" stroke="#36D6F5" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="severe" name="Major / Destroyed" stroke="#EF4444" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Searchable Building Table */}
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Building Footprint Inventory ({buildingRows.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter ID, sector, scan…"
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as DamageClass | 'all')}
                  aria-label="Filter by damage severity"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="all">All Severities</option>
                  {DAMAGE_ORDER.map((k) => (
                    <option key={k} value={k}>
                      {DAMAGE_SCALE[k].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Building</th>
                    <th className="px-4 py-2.5 font-medium">Assessment</th>
                    <th className="px-4 py-2.5 font-medium">Damage Class</th>
                    <th className="px-4 py-2.5 font-medium">Sector</th>
                    <th className="px-4 py-2.5 text-right font-medium">Confidence</th>
                    <th className="px-4 py-2.5 text-right font-medium">Area (px²)</th>
                    <th className="px-4 py-2.5 font-medium">Reliability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {buildingRows.map((row) => (
                    <tr key={`${row.assessmentId}-${row.id}`} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="px-4 py-2.5 font-mono text-[var(--text-primary)]">{row.id}</td>
                      <td className="max-w-[220px] truncate px-4 py-2.5 text-[var(--text-secondary)]">
                        {row.assessmentTitle}
                      </td>
                      <td className="px-4 py-2.5">
                        <DamageLabel damageClass={row.damageClass} />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">{row.zoneLabel}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {Math.round(row.confidence * 100)}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {row.areaPx.toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">{row.reliability}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete assessment?"
        description={`This permanently removes "${deleteTarget?.title ?? ''}" and its building records from the workspace store.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
