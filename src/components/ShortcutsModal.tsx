import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Global Controls',
    items: [
      { keys: 'Ctrl / Cmd + K', desc: 'Open command palette' },
      { keys: '?', desc: 'Toggle this shortcuts reference' },
      { keys: 'Esc', desc: 'Close modal, drawer, or palette' },
    ],
  },
  {
    title: 'Navigation (press G then letter)',
    items: [
      { keys: 'G then O', desc: 'Go to Overview' },
      { keys: 'G then N', desc: 'Start New Assessment' },
      { keys: 'G then M', desc: 'Open Interactive Map' },
      { keys: 'G then A', desc: 'Open Damage Analysis' },
      { keys: 'G then P', desc: 'Open Priority Zones' },
      { keys: 'G then B', desc: 'Open Batch Processing' },
      { keys: 'G then R', desc: 'Open Reports' },
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#040914]/70 p-4 backdrop-blur-[2px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div
        className="w-full max-w-lg rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl animate-page-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="shortcuts-title" className="text-base font-semibold text-[var(--text-primary)]">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2.5 text-xs font-semibold text-[var(--text-muted)]">
                {group.title}
              </h3>
              <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)]">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-sm"
                  >
                    <span className="text-[var(--text-secondary)]">{item.desc}</span>
                    <kbd className="shrink-0 whitespace-nowrap rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
