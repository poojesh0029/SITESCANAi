import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApiStatus } from '../context/ApiStatusContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CommandPalette } from './CommandPalette';
import { ConfirmDialog } from './ConfirmDialog';
import { FirstRunGuide } from './FirstRunGuide';
import { ShortcutsModal } from './ShortcutsModal';
import { NAV_ITEMS, Sidebar } from './Sidebar';

const G_NAV_MAP: Record<string, string> = {
  o: '/',
  n: '/assess',
  a: '/analysis',
  p: '/zones',
  m: '/map',
  b: '/batch',
  r: '/reports',
};

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const { online, refresh } = useApiStatus();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const gPressedRef = useRef(false);

  const currentNav =
    NAV_ITEMS.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to))) ??
    NAV_ITEMS[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setPaletteOpen(false);
        setShortcutsOpen(false);
        setGuideOpen(false);
        setMobileOpen(false);
        return;
      }

      if (typing) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      const lower = e.key.toLowerCase();
      if (gPressedRef.current) {
        gPressedRef.current = false;
        const targetPath = G_NAV_MAP[lower];
        if (targetPath) {
          e.preventDefault();
          navigate(targetPath);
        }
        return;
      }

      if (lower === 'g' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        gPressedRef.current = true;
        window.setTimeout(() => {
          gPressedRef.current = false;
        }, 1200);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-sm sm:px-6 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[var(--text-muted)] sm:inline whitespace-nowrap">
                SiteScan
              </span>
              <span className="hidden text-[var(--text-muted)] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-[var(--text-primary)]">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Real API connectivity indicator */}
            <button
              type="button"
              onClick={() => void refresh()}
              title={online ? 'API connected — click to re-check' : 'API unreachable — click to retry'}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] sm:inline-flex"
            >
              {online ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                  <span>API Connected</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-red-500" />
                  <span>API Offline</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 font-mono text-[10px] text-[var(--text-muted)] md:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="Open quick start guide"
              title="Quick start guide"
              className="rounded-lg p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="rounded-lg p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="hidden h-5 w-px bg-[var(--border-subtle)] md:block" />

            <div className="hidden items-center gap-2 md:flex">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  {user?.name}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] capitalize whitespace-nowrap">
                  {user?.role}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-2 text-[var(--text-secondary)] transition-colors hover:bg-red-500/10 hover:text-red-500"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px] animate-page-in">{children}</div>
        </main>

        <footer className="border-t border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-muted)] sm:px-6 lg:px-8 no-print">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>SiteScan — Decision-support platform. Does not replace ground verification.</span>
            <span className="font-mono text-[11px]">
              Press <kbd className="rounded border border-[var(--border-subtle)] px-1">?</kbd> for shortcuts
            </span>
          </div>
        </footer>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
      />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <FirstRunGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of SiteScan?"
        description="Your current in-memory session token will be cleared and you will return to the sign-in screen."
        confirmLabel="Sign out"
        destructive
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          void logout();
        }}
      />
    </div>
  );
}
