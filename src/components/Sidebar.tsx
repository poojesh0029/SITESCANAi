import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Gauge,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  PlusSquare,
  Settings,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/assess', label: 'New Assessment', icon: PlusSquare },
  { to: '/analysis', label: 'Damage Analysis', icon: BarChart3 },
  { to: '/zones', label: 'Priority Zones', icon: Layers },
  { to: '/map', label: 'Interactive Map', icon: MapIcon },
  { to: '/batch', label: 'Batch Processing', icon: Activity },
  { to: '/reports', label: 'Reports', icon: FileDown },
  { to: '/model', label: 'Model Performance', icon: Gauge },
  { to: '/methodology', label: 'Methodology', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function SiteScanLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="6"
          className="fill-[#111B2D] stroke-[#36D6F5]/50 dark:fill-[#17243A]"
          strokeWidth="1.25"
        />
        <path
          d="M7 11V8.5C7 7.67 7.67 7 8.5 7H11M17 7H19.5C20.33 7 21 7.67 21 8.5V11M21 17V19.5C21 20.33 20.33 21 19.5 21H17M11 21H8.5C7.67 21 7 20.33 7 19.5V17"
          stroke="#36D6F5"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <rect x="10.5" y="10.5" width="7" height="7" rx="1.2" fill="#36D6F5" fillOpacity="0.22" stroke="#36D6F5" strokeWidth="1.3" />
      </svg>
      {!collapsed && (
        <span className="font-display text-[17px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
          SiteScan
        </span>
      )}
    </div>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-16 items-center border-b border-[var(--border-subtle)] px-4 ${
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        }`}
      >
        <NavLink to="/" onClick={onCloseMobile} aria-label="SiteScan Home">
          <SiteScanLogo collapsed={collapsed && !isMobile} />
        </NavLink>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Primary" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onCloseMobile}
            title={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) =>
              `group flex items-center rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors duration-150 ${
                collapsed && !isMobile ? 'justify-center' : 'gap-3'
              } ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {(!collapsed || isMobile) && (
              <span className="truncate whitespace-nowrap">{label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {!isMobile && (
        <div className="border-t border-[var(--border-subtle)] p-2.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            {!collapsed && <span className="whitespace-nowrap">Collapse</span>}
            {collapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronLeft className="h-4 w-4 shrink-0" />
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ease-out lg:block no-print ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="absolute inset-0 bg-[#040914]/70 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-[264px] border-r border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
