import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PlusSquare } from 'lucide-react';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { SatelliteWorkspace } from '../components/SatelliteWorkspace';
import { EmptyState, ErrorState, SkeletonCard } from '../components/StateViews';
import { apiFetch } from '../lib/apiClient';
import { DISASTER_LABELS } from '../lib/damageScale';
import type { Assessment } from '../types/sitescan';

export function InteractiveMapPage() {
  const [searchParams] = useSearchParams();
  const requestedId = searchParams.get('id');
  const highlightZoneId = searchParams.get('zone');

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(requestedId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ assessments: Assessment[] }>('/api/assessments');
      setAssessments(res.assessments);
      if (requestedId && res.assessments.some((a) => a.id === requestedId)) {
        setSelectedId(requestedId);
      } else if (res.assessments.length > 0) {
        setSelectedId((prev) => prev ?? res.assessments[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load satellite assessments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId]);

  const active = assessments.find((a) => a.id === selectedId) ?? assessments[0] ?? null;

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <p className="text-xs font-medium text-[var(--accent)]">Geospatial Intelligence Workspace</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Interactive Satellite Map
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {assessments.length > 0 && (
            <select
              value={active?.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select assessment scene"
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({DISASTER_LABELS[a.disasterType]})
                </option>
              ))}
            </select>
          )}
          <Link
            to="/assess"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            <PlusSquare className="h-3.5 w-3.5" />
            New Assessment
          </Link>
        </div>
      </div>

      <DemoModeNotice compact />

      {loading ? (
        <SkeletonCard className="h-[520px]" />
      ) : !active ? (
        <EmptyState
          title="No satellite scenes available"
          description="Create an assessment to inspect pre/post imagery and building damage polygons."
          action={
            <Link
              to="/assess"
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]"
            >
              New Assessment
            </Link>
          }
        />
      ) : (
        <SatelliteWorkspace
          assessment={active}
          highlightZoneId={highlightZoneId}
          heightClass="h-[600px]"
        />
      )}
    </div>
  );
}
