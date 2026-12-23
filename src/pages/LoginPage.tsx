import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, Moon, Shield, Sun } from 'lucide-react';
import { SiteScanLogo } from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const HERO_IMAGE = '/src/assets/images/hero_orbital_navy_1797998623362.jpg';

const DEMO_ACCOUNTS = [
  {
    label: 'Admin',
    name: 'Elena Vance',
    email: 'admin@sitescan.local',
    password: 'SiteScanAdmin!2026',
    note: 'Full access incl. settings',
  },
  {
    label: 'Coordinator',
    name: 'Marcus Chen',
    email: 'coord@sitescan.local',
    password: 'SiteScanCoord!2026',
    note: 'Assess, map, batch, export',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError(null);
  };

  return (
    <div className="relative flex min-h-screen flex-col lg:grid lg:grid-cols-12 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left orbital visual showcase */}
      <div className="relative hidden overflow-hidden bg-[#080E1B] lg:col-span-7 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src={HERO_IMAGE}
          alt="Orbital twilight view of coastal infrastructure and Earth horizon"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080E1B]/95 via-[#080E1B]/72 to-[#080E1B]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080E1B] via-transparent to-[#080E1B]/45" />

        <div className="relative z-10 flex items-center gap-2.5">
          <SiteScanLogo />
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium tracking-wide text-[#36D6F5]">
            Humanitarian Geospatial Decision Support
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.12] tracking-tight text-white xl:text-[46px]">
            Rapid satellite damage triage when hours matter.
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#B9C7DC]">
            Compare pre- and post-disaster aerial pairs, inspect building-level severity footprints with reliability indicators, rank priority response sectors, and export field-ready packets.
          </p>

          <div className="mt-8 grid max-w-md grid-cols-3 gap-6 border-t border-white/12 pt-6 text-left">
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums text-white">3 Steps</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">Choose · Analyze · Review</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums text-white">4 Classes</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">Unified xBD severity scale</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums text-white">5 Exports</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">PNG · CSV · GeoJSON · PDF</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 max-w-lg text-xs leading-relaxed text-[#8C9EB8]">
          Decision-support only — SiteScan does not replace ground verification. When trained xBD PyTorch weights are unavailable, assessments run in clearly labeled Demo Mode.
        </p>
      </div>

      {/* Right sign-in panel */}
      <div className="relative flex flex-1 flex-col justify-between p-6 sm:p-10 lg:col-span-5 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <SiteScanLogo />
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        <div className="mx-auto my-8 w-full max-w-md">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Sign in to SiteScan
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Protected operations workspace. Sessions issue short-lived bearer tokens stored in memory only.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-7 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="coordinator@organization.org"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Local-only seeded demo accounts */}
          <div className="mt-7 border-t border-[var(--border-subtle)] pt-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <Shield className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Seeded Demo Accounts (local use only)</span>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                >
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Fill {acc.label}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
                    {acc.email}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{acc.note}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-[var(--text-muted)] lg:text-left">
          Disable seeded accounts and set a strong server secret before production deployment.
        </p>
      </div>
    </div>
  );
}
