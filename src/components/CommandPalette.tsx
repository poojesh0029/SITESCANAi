import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  FileDown,
  Gauge,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Moon,
  PlusSquare,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
  onOpenGuide: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  group: 'Navigation' | 'Actions';
  keywords: string;
  icon: typeof LayoutDashboard;
  shortcut?: string;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenShortcuts,
  onOpenGuide,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<CommandItem[]>(() => {
    const go = (path: string) => () => {
      navigate(path);
      onClose();
    };
    return [
      { id: 'overview', label: 'Overview', group: 'Navigation', keywords: 'home dashboard summary', icon: LayoutDashboard, shortcut: 'G O', action: go('/') },
      { id: 'new', label: 'New Assessment', group: 'Navigation', keywords: 'upload analyze predict scan', icon: PlusSquare, shortcut: 'G N', action: go('/assess') },
      { id: 'analysis', label: 'Damage Analysis', group: 'Navigation', keywords: 'charts breakdown distribution severity', icon: BarChart3, shortcut: 'G A', action: go('/analysis') },
      { id: 'zones', label: 'Priority Zones', group: 'Navigation', keywords: 'ranking formula sector triage', icon: Layers, shortcut: 'G P', action: go('/zones') },
      { id: 'map', label: 'Interactive Map', group: 'Navigation', keywords: 'satellite swipe split polygons leaflet', icon: MapIcon, shortcut: 'G M', action: go('/map') },
      { id: 'batch', label: 'Batch Processing', group: 'Navigation', keywords: 'queue jobs pause resume retry', icon: Activity, shortcut: 'G B', action: go('/batch') },
      { id: 'reports', label: 'Reports', group: 'Navigation', keywords: 'download export csv pdf geojson png', icon: FileDown, shortcut: 'G R', action: go('/reports') },
      { id: 'model', label: 'Model Performance', group: 'Navigation', keywords: 'metrics f1 iou confusion matrix xbd', icon: Gauge, action: go('/model') },
      { id: 'methodology', label: 'Methodology', group: 'Navigation', keywords: 'architecture responsible use limits', icon: BookOpen, action: go('/methodology') },
      { id: 'settings', label: 'Settings', group: 'Navigation', keywords: 'thresholds retention admin account', icon: Settings, action: go('/settings') },
      {
        id: 'theme',
        label: theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        group: 'Actions',
        keywords: 'dark light color mode appearance',
        icon: theme === 'dark' ? Sun : Moon,
        action: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'guide',
        label: 'Open 3-Step First-Run Guide',
        group: 'Actions',
        keywords: 'tutorial onboarding help start',
        icon: HelpCircle,
        action: () => {
          onClose();
          onOpenGuide();
        },
      },
      {
        id: 'shortcuts',
        label: 'Keyboard Shortcuts Reference',
        group: 'Actions',
        keywords: 'keys hotkeys help',
        icon: HelpCircle,
        shortcut: '?',
        action: () => {
          onClose();
          onOpenShortcuts();
        },
      },
    ];
  }, [navigate, onClose, onOpenGuide, onOpenShortcuts, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) setActiveIndex(0);
  }, [filtered.length, activeIndex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-start justify-center bg-[#040914]/70 px-4 pt-[12vh] backdrop-blur-[2px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl animate-page-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                filtered[activeIndex].action();
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Jump to a screen or action…"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
              No commands matching &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    <span className="font-medium">{item.label}</span>
                  </span>
                  <span className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{item.group}</span>
                    {item.shortcut && (
                      <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[11px]">
                        {item.shortcut}
                      </kbd>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
