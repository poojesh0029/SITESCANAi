import { ArrowRight, CheckCircle2, ImagePlus, Layers, SlidersHorizontal, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface FirstRunGuideProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: '01',
    icon: ImagePlus,
    title: 'Choose pre & post imagery',
    desc: 'Select a bundled satellite sample pair or upload matched PNG, JPEG, or WebP images. Dimensions are verified automatically.',
  },
  {
    num: '02',
    icon: SlidersHorizontal,
    title: 'Set thresholds & analyze',
    desc: 'Tune detection confidence, damage confidence, and sector grid resolution, then run analysis in Demo Mode or with connected model weights.',
  },
  {
    num: '03',
    icon: Layers,
    title: 'Review, prioritize & export',
    desc: 'Compare pre/post rasters with the swipe slider, click building polygons to inspect reliability, rank priority zones, and download reports.',
  },
];

export function FirstRunGuide({ open, onClose }: FirstRunGuideProps) {
  const navigate = useNavigate();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center bg-[#040914]/72 p-4 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl animate-page-in sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--accent)]">Quick Start Guide</p>
            <h2 id="guide-title" className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              Finish your first assessment in three steps
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="flex flex-col rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-[var(--accent)]" />
                  <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    {s.num}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {s.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF9F43]" />
          <span>
            Remember: SiteScan supports triage decisions and never replaces ground verification.
            Demo Mode results are illustrative until trained xBD weights are attached.
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/assess');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            Start New Assessment
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
