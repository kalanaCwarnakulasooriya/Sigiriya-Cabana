import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  UserMinus,
  UserPlus,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { fetchSecurityAuditLogs } from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import type {
  SecurityAuditCategory,
  SecurityAuditLogEntry,
  SecurityEventType,
} from '@/types';

const EVENT_BADGE_META: Record<
  SecurityEventType,
  { label: string; className: string; Icon: LucideIcon }
> = {
  LOGIN_SUCCESS: {
    label: 'Login Success',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: CheckCircle2,
  },
  LOGIN_FAILED: {
    label: 'Login Failed',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
    Icon: XCircle,
  },
  ACCOUNT_LOCKED: {
    label: 'Account Locked',
    className: 'border-amber-300 bg-amber-50 text-amber-900',
    Icon: ShieldAlert,
  },
  PASSWORD_RESET: {
    label: 'Password Reset',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    Icon: KeyRound,
  },
  PASSWORD_CHANGED: {
    label: 'Password Changed',
    className: 'border-teal-200 bg-teal-50 text-teal-800',
    Icon: KeyRound,
  },
  FIRST_LOGIN_PASSWORD_SET: {
    label: 'First-Login Password Set',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: KeyRound,
  },
  LOGOUT: {
    label: 'Logged Out',
    className: 'border-stone-200 bg-stone-100 text-stone-700',
    Icon: LogOut,
  },
  USER_CREATED: {
    label: 'User Created',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: UserPlus,
  },
  USER_ROLE_UPDATED: {
    label: 'User Updated',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
    Icon: UserCog,
  },
  USER_DELETED: {
    label: 'User Deleted',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
    Icon: UserMinus,
  },
};

const AUDIT_FILTER_TABS: readonly {
  key: SecurityAuditCategory;
  label: string;
}[] = [
  { key: 'all', label: 'All' },
  { key: 'logins', label: 'Logins' },
  { key: 'failed', label: 'Failed / Locked' },
  { key: 'changes', label: 'Password & User Changes' },
];

const summarizeUserAgent = (ua: string): string => {
  if (!ua || ua === 'unknown') return 'Unknown client';
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/curl/i.test(ua)) browser = 'curl';

  let os = '';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return os ? `${browser} on ${os}` : browser;
};

const formatAuditTimestamp = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
};

interface SecurityAuditLogCardProps {
  refreshSignal?: number;
}

export function SecurityAuditLogCard({
  refreshSignal = 0,
}: SecurityAuditLogCardProps) {
  const [category, setCategory] = useState<SecurityAuditCategory>('all');
  const [logs, setLogs] = useState<SecurityAuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchSecurityAuditLogs(30, category);
      setLogs(data);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Unable to load security audit events.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs, refreshSignal]);

  return (
    <div className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold-light">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-2xl font-medium text-forest">
              Security &amp; Login Audit Log
            </h2>
            <p className="mt-1 text-xs text-charcoal-muted">
              Complete authentication, lockout, password, and team role audit
              trail across Jungle Life Admin.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadLogs()}
          disabled={isLoading}
          className="btn-outline py-2 text-xs disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
          />
          Refresh Log
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {AUDIT_FILTER_TABS.map((tab) => {
          const active = category === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategory(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-forest text-cream shadow-sm'
                  : 'border border-forest/15 bg-cream text-forest/75 hover:border-forest/30 hover:text-forest'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 flex items-center justify-center gap-2 py-10 text-xs text-charcoal-muted">
          <Loader2 className="h-4 w-4 animate-spin text-terracotta" />
          Loading security activity...
        </div>
      ) : logs.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-forest/15 bg-cream/60 p-8 text-center text-xs text-charcoal-muted">
          No security events match this filter yet.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-forest/10 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                <th className="pb-3 pr-4">Event</th>
                <th className="pb-3 pr-4">Account</th>
                <th className="pb-3 pr-4">IP Address</th>
                <th className="pb-3 pr-4">Client / Device</th>
                <th className="pb-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/8">
              {logs.map((entry) => {
                const meta =
                  EVENT_BADGE_META[entry.eventType] ??
                  EVENT_BADGE_META.LOGIN_SUCCESS;
                const Icon = meta.Icon;
                return (
                  <tr
                    key={entry._id}
                    className="transition-colors hover:bg-cream/60"
                  >
                    <td className="py-3 pr-4 align-top">
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        {meta.label}
                      </span>
                      {entry.details && (
                        <p className="mt-1 max-w-xs text-[11px] text-charcoal-muted">
                          {entry.details}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 align-top font-semibold text-forest">
                      {entry.username || 'unknown'}
                    </td>
                    <td className="py-3 pr-4 align-top">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-forest/85">
                        <Globe className="h-3 w-3 text-terracotta" />
                        {entry.ipAddress || 'unknown'}
                      </span>
                    </td>
                    <td
                      className="py-3 pr-4 align-top text-charcoal-muted"
                      title={entry.userAgent}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Monitor className="h-3 w-3 shrink-0 text-forest/50" />
                        <span>{summarizeUserAgent(entry.userAgent)}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3 text-right align-top text-[11px] font-medium text-charcoal-muted">
                      {formatAuditTimestamp(entry.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
