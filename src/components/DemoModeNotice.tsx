import { Info, ShieldAlert } from 'lucide-react';

interface DemoModeNoticeProps {
  compact?: boolean;
  className?: string;
}

export function DemoModeNotice({ compact = false, className = '' }: DemoModeNoticeProps) {
  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#FF9F43]/30 bg-[#FF9F43]/8 px-3.5 py-2 text-xs text-[var(--text-primary)] ${className}`}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-orange-700 dark:text-[#FF9F43]">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          Demo Mode
        </span>
        <span className="text-[var(--text-muted)]" aria-hidden="true">
          ·
        </span>
        <span className="text-[var(--text-secondary)]">
          Trained xBD weights are not loaded. Outputs are illustrative decision-support only and do not replace ground verification.
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-[#FF9F43]/30 bg-[#FF9F43]/8 px-4 py-3 text-sm ${className}`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-700 dark:text-[#FF9F43]" />
      <p className="leading-relaxed text-[var(--text-secondary)]">
        <strong className="font-semibold text-[var(--text-primary)]">
          Decision-support only — does not replace ground verification.
        </strong>{' '}
        SiteScan is currently running in <strong className="font-semibold text-orange-700 dark:text-[#FF9F43]">Demo Mode</strong> because trained Siamese ResNet34 U-Net weights are not loaded in this runtime. Model evaluation metrics are marked &ldquo;Not yet evaluated.&rdquo;
      </p>
    </div>
  );
}
