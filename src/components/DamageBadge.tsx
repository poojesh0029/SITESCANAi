import type { DamageClass } from '../types/sitescan';
import { DAMAGE_SCALE } from '../lib/damageScale';

interface DamageLabelProps {
  damageClass: DamageClass;
  compact?: boolean;
  className?: string;
}

/** Always pairs damage color with explicit icon and human-readable label (zero hue-only signaling). */
export function DamageLabel({ damageClass, compact = false, className = '' }: DamageLabelProps) {
  const meta = DAMAGE_SCALE[damageClass];
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: meta.hex }} aria-hidden="true" />
      <span className="font-medium text-[var(--text-primary)]">
        {compact ? meta.shortLabel : meta.label}
      </span>
    </span>
  );
}
