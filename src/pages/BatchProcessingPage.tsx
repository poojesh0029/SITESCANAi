import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { EmptyState, ErrorState, SkeletonCard } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/apiClient';
import { DISASTER_LABELS } from '../lib/damageScale';
import type { BatchJob, SamplePair } from '../types/sitescan';

const STATUS_LABELS: Record<BatchJob['status'], string> = {
  queued: 'Queued',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
  completed_with_errors: 'Completed with Errors',
  failed: 'Failed',
};

export function BatchProcessingPage() {
  const { pushToast } = useToast();
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [samples, setSamples] = useState<SamplePair[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [jobName, setJobName] = useState('Regional Post-Event Batch');
  const [selectedSampleIds, setSelectedSampleIds] = useState<string[]>([]);
  const [includeFailureTest, setIncludeFailureTest] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BatchJob | null>(null);

  const fetchJobs = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [jRes, sRes] = await Promise.all([
        apiFetch<{ jobs: BatchJob[] }>('/api/batch/jobs'),
        silent ? Promise.resolve(null) : apiFetch<{ samples: SamplePair[] }>('/api/samples'),
      ]);
      setJobs(jRes.jobs);
      if (sRes) {
        setSamples(sRes.samples);
        setSelectedSampleIds((prev) =>
          prev.length > 0 ? prev : sRes.samples.map((s) => s.id),
        );
      }
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Unable to load batch jobs.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void fetchJobs(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll smoothly while any batch job is running
  useEffect(() => {
    const anyRunning = jobs.some((j) => j.status === 'running');
    if (!anyRunning) return;
    const id = window.setInterval(() => {
      void fetchJobs(true);
    }, 800);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs]);

  const toggleSample = (id: string) => {
    setSelectedSampleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleCreate = async () => {
    if (selectedSampleIds.length === 0) {
      pushToast({ title: 'Select at least one pair', variant: 'warning' });
      return;
    }
    setCreating(true);
    try {
      await apiFetch('/api/batch/jobs', {
        method: 'POST',
        body: JSON.stringify({
          name: jobName.trim() || 'Batch Assessment Queue',
          sampleIds: selectedSampleIds,
          includeFailureTest,
        }),
      });
      pushToast({ title: 'Batch queue started', description: `${selectedSampleIds.length + (includeFailureTest ? 1 : 0)} pairs queued.`, variant: 'success' });
      await fetchJobs(true);
    } catch (err) {
      pushToast({ title: 'Could not start batch', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleAction = async (jobId: string, action: 'pause' | 'resume' | 'retry', itemId?: string) => {
    try {
      await apiFetch(`/api/batch/jobs/${encodeURIComponent(jobId)}/${action}`, {
        method: 'POST',
        body: JSON.stringify(itemId ? { itemId } : {}),
      });
      await fetchJobs(true);
    } catch (err) {
      pushToast({ title: `Action "${action}" failed`, description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/batch/jobs/${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' });
      pushToast({ title: 'Batch job removed', description: deleteTarget.name, variant: 'info' });
      setDeleteTarget(null);
      await fetchJobs(true);
    } catch (err) {
      pushToast({ title: 'Delete failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  if (error) return <ErrorState message={error} onRetry={() => void fetchJobs(false)} />;

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <p className="text-xs font-medium text-[var(--accent)]">Multi-Pair Queue Orchestration</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
          Batch Processing
        </h1>
      </div>

      <DemoModeNotice compact />

      {/* Queue Builder */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Queue New Batch Job</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <input
              type="text"
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder="Batch job name"
              className="w-full max-w-md rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              {samples.map((s) => {
                const checked = selectedSampleIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSample(s.id)}
                      className="h-3.5 w-3.5 accent-[#36D6F5]"
                    />
                    <span>{s.name}</span>
                    <span className="text-[var(--text-muted)]">({DISASTER_LABELS[s.disasterType]})</span>
                  </label>
                );
              })}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={includeFailureTest}
                onChange={(e) => setIncludeFailureTest(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#36D6F5]"
              />
              <span>Include sample dimension-mismatch pair (demonstrates error handling &amp; retry)</span>
            </label>
          </div>
          <div className="flex items-end justify-start lg:col-span-4 lg:justify-end">
            <button
              type="button"
              disabled={creating || selectedSampleIds.length === 0}
              onClick={() => void handleCreate()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Launch Batch Queue
            </button>
          </div>
        </div>
      </section>

      {/* Active & Historical Jobs */}
      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No batch jobs yet"
          description="Select multiple satellite pairs above to run automated queue triage with pause, resume, and retry controls."
        />
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{job.name}</h3>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">{job.id}</span>
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      · {STATUS_LABELS[job.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {job.completedItems}/{job.totalItems} completed · {job.failedItems} failed · {job.progress}%
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {job.status === 'running' && (
                    <button
                      type="button"
                      onClick={() => void handleAction(job.id, 'pause')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </button>
                  )}
                  {job.status === 'paused' && (
                    <button
                      type="button"
                      onClick={() => void handleAction(job.id, 'resume')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </button>
                  )}
                  {job.failedItems > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleAction(job.id, 'retry')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF9F43]/40 bg-[#FF9F43]/10 px-3 py-1.5 text-xs font-semibold text-orange-700 dark:text-[#FF9F43]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry Failed
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(job)}
                    aria-label={`Delete batch job ${job.name}`}
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-muted)] hover:border-red-500/40 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Overall progress bar */}
              <div className="h-1 w-full bg-[var(--bg-elevated)]">
                <div
                  className={`h-full transition-all duration-300 ${
                    job.failedItems > 0 && job.status !== 'running'
                      ? 'bg-[#FF9F43]'
                      : job.status === 'completed'
                        ? 'bg-emerald-500'
                        : 'bg-[var(--accent)]'
                  }`}
                  style={{ width: `${job.progress}%` }}
                />
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {job.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {item.status === 'completed' && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        )}
                        {item.status === 'failed' && (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                        )}
                        {item.status === 'processing' && (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
                        )}
                        <span className="font-medium text-[var(--text-primary)]">
                          {item.pairName}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {DISASTER_LABELS[item.disasterType]}
                        </span>
                        {item.retries > 0 && (
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            retry #{item.retries}
                          </span>
                        )}
                      </div>
                      {item.errorMessage && (
                        <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                          {item.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {item.status === 'completed'
                          ? `${item.buildingCount ?? 0} bldgs`
                          : item.status === 'processing'
                            ? `${item.progress}%`
                            : item.status}
                      </span>
                      {item.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => void handleAction(job.id, 'retry', item.id)}
                          className="text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          Retry
                        </button>
                      )}
                      {item.assessmentId && (
                        <Link
                          to={`/map?id=${encodeURIComponent(item.assessmentId)}`}
                          className="text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          Open
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete batch job?"
        description={`Remove "${deleteTarget?.name ?? ''}" from the queue history? Completed assessments created by this batch will remain available.`}
        confirmLabel="Delete Job"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
