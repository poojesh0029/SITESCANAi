import { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, ShieldCheck, Terminal } from 'lucide-react';
import { DamageLabel } from '../components/DamageBadge';
import { ErrorState, SkeletonCard } from '../components/StateViews';
import { apiFetch } from '../lib/apiClient';
import { DAMAGE_ORDER, DAMAGE_SCALE } from '../lib/damageScale';
import type { ModelMetricsResponse } from '../types/sitescan';

export function ModelPerformancePage() {
  const [metrics, setMetrics] = useState<ModelMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ModelMetricsResponse>('/api/model/metrics');
      setMetrics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch model evaluation metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <p className="text-xs font-medium text-[var(--accent)]">Evaluation &amp; Reliability Transparency</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
          Model Performance
        </h1>
      </div>

      {loading || !metrics ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <>
          {/* Honest Unevaluated Banner */}
          <div className="flex items-start gap-3 rounded-xl border border-[#FF9F43]/35 bg-[#FF9F43]/10 p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-orange-700 dark:text-[#FF9F43]" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Status: {metrics.statusLabel} ({metrics.mode === 'demo' ? 'Demo Mode Active' : 'Model Loaded'})
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {metrics.message}
              </p>
            </div>
          </div>

          {/* Model Metadata */}
          <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-3">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Architecture</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Cpu className="h-4 w-4 text-[var(--accent)]" />
                {metrics.modelArchitecture}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Target Benchmark</p>
              <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">{metrics.dataset}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Weights Loaded</p>
              <p className="mt-1 text-sm font-semibold text-orange-700 dark:text-[#FF9F43]">
                {metrics.weightsLoaded ? 'Yes' : 'No — running Demo Mode'}
              </p>
            </div>
          </div>

          {/* KPI Grid (explicitly honest) */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'xView2 Harmonic Score', val: metrics.overall.xview2Score, note: '0.3 × Loc F1 + 0.7 × Dmg F1' },
              { label: 'Localization F1', val: metrics.overall.localizationF1, note: 'Building footprint mask' },
              { label: 'Damage Macro-F1', val: metrics.overall.damageMacroF1, note: 'Across 4 severity classes' },
              { label: 'Mean IoU', val: metrics.overall.meanIoU, note: 'Building boundary overlap' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <p className="text-xs font-medium text-[var(--text-muted)]">{item.label}</p>
                <p className="mt-3 font-display text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                  {item.val !== null ? item.val.toFixed(3) : 'Not yet evaluated'}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{item.note}</p>
              </div>
            ))}
          </div>

          {/* Per-Disaster Breakdown + Confusion Matrix Scaffold */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-6">
              <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Metrics by Disaster Type
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Event Type</th>
                      <th className="px-4 py-2.5 text-right font-medium">Samples</th>
                      <th className="px-4 py-2.5 text-right font-medium">Loc F1</th>
                      <th className="px-4 py-2.5 text-right font-medium">Dmg F1</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {metrics.perDisaster.map((row) => (
                      <tr key={row.disasterType}>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{row.label}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {row.sampleCount ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {row.localizationF1 !== null ? row.localizationF1.toFixed(3) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {row.damageMacroF1 !== null ? row.damageMacroF1.toFixed(3) : '—'}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4x4 Confusion Matrix Scaffold */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Damage Confusion Matrix (4×4)
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                  {metrics.confusionMatrix.values ? 'Verified' : 'Awaiting evaluation'}
                </span>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-center text-xs">
                  <thead>
                    <tr>
                      <th className="p-2 text-left text-[11px] font-medium text-[var(--text-muted)]">
                        True \ Pred
                      </th>
                      {DAMAGE_ORDER.map((cls) => (
                        <th key={cls} className="p-2 font-medium text-[var(--text-secondary)]">
                          {DAMAGE_SCALE[cls].shortLabel}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAMAGE_ORDER.map((rowCls, ri) => (
                      <tr key={rowCls}>
                        <td className="p-2 text-left font-medium">
                          <DamageLabel damageClass={rowCls} compact />
                        </td>
                        {DAMAGE_ORDER.map((colCls, ci) => {
                          const v = metrics.confusionMatrix.values?.[ri]?.[ci];
                          return (
                            <td
                              key={colCls}
                              className="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono tabular-nums text-[var(--text-muted)]"
                            >
                              {v !== undefined ? v : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Cross-Disaster Generalization & Limitations */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Cross-Disaster Generalization Analysis
              </h2>
              <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                {metrics.crossDisasterAnalysis.map((item) => (
                  <div key={`${item.trainSet}-${item.testSet}`} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {item.trainSet} → {item.testSet}
                      </span>
                      <span
                        className={`font-medium ${
                          item.domainShiftRisk === 'High'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-[#FF9F43]'
                        }`}
                      >
                        Shift Risk: {item.domainShiftRisk}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.notes}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                Known Operational Limitations
              </h2>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                <li>• Overhead optical imagery misses soft-story collapse, foundation cracks, and interior damage.</li>
                <li>• Heavy clouds, smoke plumes, snow cover, and steep off-nadir viewing angles sharply lower accuracy.</li>
                <li>• Informal settlements with touching roofs are harder to segment cleanly than rectilinear blocks.</li>
                <li>• Minor Damage is consistently the most ambiguous class in xBD and carries lower human inter-rater agreement.</li>
              </ul>

              <div className="mt-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Run verified evaluation locally
                </p>
                <code className="mt-1.5 block overflow-x-auto font-mono text-[11px] text-[var(--text-primary)]">
                  {metrics.evaluationCommand}
                </code>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
