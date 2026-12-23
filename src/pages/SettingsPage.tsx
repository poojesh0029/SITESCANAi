import { useEffect, useState } from 'react';
import { Moon, RefreshCw, Save, Shield, Sun } from 'lucide-react';
import { useApiStatus } from '../context/ApiStatusContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/apiClient';

interface SettingsPayload {
  defaultThresholds: {
    detectionConfidence: number;
    damageConfidence: number;
    minBuildingAreaPx: number;
    gridCols: number;
    gridRows: number;
  };
  autoIncludeDisclaimerInExports: boolean;
  demoModeBannerLocked: boolean;
  maxUploadSizeMb: number;
  retentionDays: number;
}

export function SettingsPage() {
  const { user, expiresAt } = useAuth();
  const { theme, setTheme } = useTheme();
  const { online, health, refresh } = useApiStatus();
  const { pushToast } = useToast();

  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    void apiFetch<{ settings: SettingsPayload }>('/api/settings')
      .then((res) => setSettings(res.settings))
      .catch(() => undefined);
  }, []);

  const handleSave = async () => {
    if (!settings || !isAdmin) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ settings: SettingsPayload }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          defaultThresholds: settings.defaultThresholds,
          autoIncludeDisclaimerInExports: settings.autoIncludeDisclaimerInExports,
          maxUploadSizeMb: settings.maxUploadSizeMb,
          retentionDays: settings.retentionDays,
        }),
      });
      setSettings(res.settings);
      pushToast({ title: 'Settings saved', description: 'Workspace defaults updated.', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save settings.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <p className="text-xs font-medium text-[var(--accent)]">Workspace Preferences &amp; Controls</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
          Settings
        </h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Account & Session */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Shield className="h-4 w-4 text-[var(--accent)]" />
            Active Session &amp; Role
          </h2>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Signed-in User</dt>
              <dd className="font-medium text-[var(--text-primary)]">{user?.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Email</dt>
              <dd className="font-mono text-[var(--text-secondary)]">{user?.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Role</dt>
              <dd className="font-semibold capitalize text-[var(--accent)]">{user?.role}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Token Expires</dt>
              <dd className="font-mono tabular-nums text-[var(--text-secondary)]">
                {expiresAt ? new Date(expiresAt).toLocaleTimeString() : '—'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Appearance & API Health */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Appearance &amp; Connectivity
          </h2>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">Interface Theme</span>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  theme === 'dark'
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Midnight Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  theme === 'light'
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-xs">
            <div>
              <p className="font-medium text-[var(--text-primary)]">
                API Status: {online ? 'Connected' : 'Offline'}
              </p>
              <p className="mt-0.5 text-[var(--text-muted)]">
                {health ? `${health.service} · mode: ${health.mode}` : 'Unable to reach /api/health'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Re-check
            </button>
          </div>
        </section>
      </div>

      {/* Admin-only Platform Defaults */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Default Assessment Thresholds &amp; Retention
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {isAdmin
                ? 'Administrator privileges verified — changes persist to server storage.'
                : 'Read-only for Coordinator role. Sign in as Admin to modify platform defaults.'}
            </p>
          </div>
          {isAdmin && settings && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : 'Save Defaults'}
            </button>
          )}
        </div>

        {settings && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Detection Confidence
              </label>
              <input
                type="number"
                step={0.05}
                min={0.1}
                max={0.95}
                disabled={!isAdmin}
                value={settings.defaultThresholds.detectionConfidence}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultThresholds: {
                      ...settings.defaultThresholds,
                      detectionConfidence: Number(e.target.value),
                    },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm tabular-nums disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Damage Confidence
              </label>
              <input
                type="number"
                step={0.05}
                min={0.1}
                max={0.95}
                disabled={!isAdmin}
                value={settings.defaultThresholds.damageConfidence}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultThresholds: {
                      ...settings.defaultThresholds,
                      damageConfidence: Number(e.target.value),
                    },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm tabular-nums disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Max Upload Size (MB)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                disabled={!isAdmin}
                value={settings.maxUploadSizeMb}
                onChange={(e) =>
                  setSettings({ ...settings, maxUploadSizeMb: Number(e.target.value) || 10 })
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm tabular-nums disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Retention Policy (days)
              </label>
              <input
                type="number"
                min={7}
                max={365}
                disabled={!isAdmin}
                value={settings.retentionDays}
                onChange={(e) =>
                  setSettings({ ...settings, retentionDays: Number(e.target.value) || 90 })
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm tabular-nums disabled:opacity-60"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
