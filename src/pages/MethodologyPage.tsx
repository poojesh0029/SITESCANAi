import { ArrowRight, BookOpen, ShieldAlert } from 'lucide-react';
import { DamageLabel } from '../components/DamageBadge';
import { DAMAGE_ORDER, DAMAGE_SCALE } from '../lib/damageScale';
import { PRIORITY_FORMULA_TEXT, PRIORITY_NORMALIZATION_TEXT } from '../lib/priorityFormula';

const PIPELINE = [
  { title: '1. Pair Validation', desc: 'Checks PNG/JPEG/WebP magic bytes, 10 MB limit, and exact pixel dimension alignment.' },
  { title: '2. Siamese Encoder', desc: 'Shared ResNet34 extracts multi-scale features from pre- and post-disaster tiles.' },
  { title: '3. Dual U-Net Heads', desc: 'Localization head outputs building masks; fused difference decoder predicts 4 damage classes.' },
  { title: '4. Polygonization', desc: 'Contours simplify to pixel polygons with confidence and reliability indicators.' },
  { title: '5. Zone Ranking', desc: 'Aggregates weighted counts per sector with transparent scoring formula.' },
  { title: '6. Human Verification', desc: 'Field engineers confirm high-priority areas before any operational action.' },
];

export function MethodologyPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <p className="text-xs font-medium text-[var(--accent)]">Architecture &amp; Responsible Use</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
          Methodology
        </h1>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <BookOpen className="h-4 w-4 text-[var(--accent)]" />
          <span>End-to-End Assessment Pipeline</span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PIPELINE.map((stage) => (
            <div
              key={stage.title}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[var(--text-primary)]">{stage.title}</h2>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {stage.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Unified Damage Classification Scale (xBD Standard)
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DAMAGE_ORDER.map((cls) => {
            const meta = DAMAGE_SCALE[cls];
            return (
              <div
                key={cls}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <DamageLabel damageClass={cls} />
                <p className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
                  Priority weight: {meta.weight}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {meta.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Coordinate Honesty Policy
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            SiteScan strictly distinguishes georeferenced imagery from plain image files. When real WGS84 bounding-box coordinates are supplied, the workspace renders a standard geographic Leaflet basemap (OpenStreetMap). Otherwise, imagery opens in Leaflet <code className="font-mono">CRS.Simple</code> labeled explicitly as an <strong>image-coordinate workspace</strong> measured in pixels from the top-left origin. SiteScan never fabricates latitude or longitude.
          </p>
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] text-[var(--text-primary)]">
            <p>{PRIORITY_FORMULA_TEXT}</p>
            <p className="mt-1 text-[var(--text-secondary)]">{PRIORITY_NORMALIZATION_TEXT}</p>
          </div>
        </section>

        <section className="rounded-xl border border-[#FF9F43]/35 bg-[#FF9F43]/8 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <ShieldAlert className="h-4 w-4 text-orange-700 dark:text-[#FF9F43]" />
            <span>Responsible Use Statement</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            SiteScan is engineered to support humanitarian triage and resource allocation, <strong>not to replace ground verification</strong>. Automated outputs must never be used as the sole basis for structural condemnation, insurance denial, evacuation orders, or legal determinations. Always cross-check low-confidence (&ldquo;Review Recommended&rdquo;) footprints with local engineers, civil defense teams, and community liaisons.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            All source files for standalone Python/FastAPI + SQLAlchemy + PyTorch deployment are included in <code className="font-mono">backend/</code>, <code className="font-mono">ml/</code>, and <code className="font-mono">docker-compose.yml</code>.
          </p>
        </section>
      </div>
    </div>
  );
}
