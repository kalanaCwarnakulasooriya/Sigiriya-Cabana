import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  createAdminUser,
  deleteAdminUser,
  fetchAdminUsers,
  resetAdminUserPassword,
  updateAdminUser,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { SecurityAuditLogCard } from '@/components/admin/SecurityAuditLogCard';
import { LuxurySelect, type LuxurySelectOption } from '@/components/LuxurySelect';
import {
  ADMIN_ROLE_OPTIONS,
  getRoleMeta,
} from '@/utils/rbac';
import {
  checkPasswordStrength,
  getPasswordPolicyError,
} from '@/utils/passwordPolicy';
import type { AdminRole, AdminStatus, AdminUser } from '@/types';

type SecuritySectionTab = 'users' | 'audit';

const ROLE_SELECT_OPTIONS: readonly LuxurySelectOption<AdminRole>[] =
  ADMIN_ROLE_OPTIONS.map((r) => ({
    value: r.value,
    label: r.label,
  }));

const STATUS_SELECT_OPTIONS: readonly LuxurySelectOption<AdminStatus>[] = [
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

const formatLastLogin = (iso?: string | null): string => {
  if (!iso) return 'Never signed in';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never signed in';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
};

const generateTempPassword = (): string => {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(all),
    pick(all),
    pick(all),
    pick(all),
  ];
  return chars.sort(() => Math.random() - 0.5).join('');
};

interface CreatedCredentialBanner {
  fullName: string;
  username: string;
  email: string;
  role: AdminRole;
  temporaryPassword: string;
  deliveredVia: 'resend' | 'smtp' | 'console';
}

export function AdminUsersSecurityPage() {
  const { admin: currentAdmin, refreshSession } = useAdminAuth();
  const [activeSection, setActiveSection] =
    useState<SecuritySectionTab>('users');

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [auditRefreshSignal, setAuditRefreshSignal] = useState(0);
  const [createdCredentials, setCreatedCredentials] =
    useState<CreatedCredentialBanner | null>(null);
  const [copiedCredentials, setCopiedCredentials] = useState(false);

  // Add User Modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('reservation_manager');
  const [newTempPassword, setNewTempPassword] = useState('');
  const [showNewTempPassword, setShowNewTempPassword] = useState(false);
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit User Modal state
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<AdminRole>('reservation_manager');
  const [editStatus, setEditStatus] = useState<AdminStatus>('active');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Reset Password Modal state
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [resetTempPassword, setResetTempPassword] = useState('');
  const [showResetTempPassword, setShowResetTempPassword] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  };

  const loadUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    setError(null);
    try {
      const data = await fetchAdminUsers();
      setUsers(data);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Failed to load admin team members.')
      );
    } finally {
      setIsLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  // ---------- Add New User ----------
  const openAddModal = () => {
    setNewFullName('');
    setNewUsername('');
    setNewEmail('');
    setNewRole('reservation_manager');
    setNewTempPassword(generateTempPassword());
    setShowNewTempPassword(false);
    setAddError(null);
    setAddModalOpen(true);
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);

    const policyErr = getPasswordPolicyError(newTempPassword);
    if (policyErr) {
      setAddError(policyErr);
      return;
    }

    setAddSubmitting(true);
    try {
      const issuedTempPassword = newTempPassword;
      const { user, message, emailDelivery } = await createAdminUser({
        fullName: newFullName.trim(),
        username: newUsername.trim().toLowerCase(),
        email: newEmail.trim().toLowerCase(),
        role: newRole,
        temporaryPassword: issuedTempPassword,
      });
      setUsers((prev) => [...prev, user]);
      setAuditRefreshSignal((n) => n + 1);
      setCreatedCredentials({
        fullName: user.fullName || user.username,
        username: user.username,
        email: user.email || newEmail.trim().toLowerCase(),
        role: user.role,
        temporaryPassword: issuedTempPassword,
        deliveredVia: emailDelivery.deliveredVia,
      });
      setCopiedCredentials(false);
      setAddModalOpen(false);
      showToast(message);
    } catch (err) {
      setAddError(
        extractApiErrorMessage(err, 'Unable to create admin user.')
      );
    } finally {
      setAddSubmitting(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCredentials) return;
    const roleLabel = getRoleMeta(createdCredentials.role).label;
    const loginUrl = `${window.location.origin}/admin/login`;
    const summaryText = [
      `Jungle Life — Admin Console Access`,
      `Login URL: ${loginUrl}`,
      `Name: ${createdCredentials.fullName}`,
      `Username: ${createdCredentials.username}`,
      `Temporary Password: ${createdCredentials.temporaryPassword}`,
      `Role: ${roleLabel}`,
      `Note: You will be prompted to set a new strong password on your first sign-in.`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedCredentials(true);
      window.setTimeout(() => setCopiedCredentials(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  // ---------- Edit Role / Status ----------
  const openEditModal = (user: AdminUser) => {
    setEditingUser(user);
    setEditFullName(user.fullName || user.username);
    setEditUsername(user.username || '');
    setEditEmail(user.email || '');
    setEditRole(user.role);
    setEditStatus(user.status || 'active');
    setEditError(null);
  };

  const handleSaveUserEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);

    const cleanUsername = editUsername.trim().toLowerCase();
    if (
      cleanUsername !== editingUser.username &&
      !/^[a-z0-9._]{3,30}$/.test(cleanUsername)
    ) {
      setEditError(
        'Username must be 3–30 characters using lowercase letters, numbers, underscores, or dots.'
      );
      return;
    }

    setEditSubmitting(true);

    try {
      const { user, message } = await updateAdminUser(editingUser.id, {
        fullName: editFullName.trim(),
        username: cleanUsername,
        email: editEmail.trim().toLowerCase(),
        role: editRole,
        status: editStatus,
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
      if (user.id === currentAdmin?.id) {
        void refreshSession();
      }
      setAuditRefreshSignal((n) => n + 1);
      setEditingUser(null);
      showToast(message);
    } catch (err) {
      setEditError(
        extractApiErrorMessage(err, 'Unable to update user details.')
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  // ---------- Reset User Password ----------
  const openResetPasswordModal = (user: AdminUser) => {
    setResetTarget(user);
    setResetTempPassword(generateTempPassword());
    setShowResetTempPassword(false);
    setResetError(null);
  };

  const handleConfirmResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    const policyErr = getPasswordPolicyError(resetTempPassword);
    if (policyErr) {
      setResetError(policyErr);
      return;
    }

    setResetSubmitting(true);
    try {
      const { user, message } = await resetAdminUserPassword(
        resetTarget.id,
        resetTempPassword
      );
      setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
      setAuditRefreshSignal((n) => n + 1);
      setResetTarget(null);
      showToast(message);
    } catch (err) {
      setResetError(
        extractApiErrorMessage(err, 'Unable to reset user password.')
      );
    } finally {
      setResetSubmitting(false);
    }
  };

  // ---------- Delete User ----------
  const handleDeleteUser = async (user: AdminUser) => {
    if (
      !window.confirm(
        `Delete admin user "${user.fullName || user.username}" (@${user.username})? This action cannot be undone.`
      )
    ) {
      return;
    }
    setBusyUserId(user.id);
    setError(null);
    try {
      const msg = await deleteAdminUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setAuditRefreshSignal((n) => n + 1);
      showToast(msg);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete user.'));
    } finally {
      setBusyUserId(null);
    }
  };

  const newPwdChecks = checkPasswordStrength(newTempPassword);
  const resetPwdChecks = checkPasswordStrength(resetTempPassword);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="sticky top-[65px] z-20 -mx-5 -mt-5 border-b border-[#E5DFD5]/80 bg-[#FAF8F5]/95 px-5 pb-4 pt-5 backdrop-blur-sm sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-5 sm:pt-6 lg:top-0 lg:-mx-10 lg:-mt-10 lg:px-10 lg:pb-5 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow-label">Access Control &amp; Compliance</span>
            <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
              Users &amp; Security
            </h1>
            <p className="mt-1 text-sm text-charcoal-muted">
              Manage team roles, account status, password resets, and monitor the
              Jungle Life security audit log.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void loadUsers();
                setAuditRefreshSignal((n) => n + 1);
              }}
              disabled={isLoadingUsers}
              className="btn-outline py-2 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingUsers ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="btn-terracotta py-2.5 text-xs"
            >
              <UserPlus className="h-4 w-4" />
              Add New User
            </button>
          </div>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-forest/12 bg-white p-1.5 shadow-luxury-sm">
        <button
          type="button"
          onClick={() => setActiveSection('users')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
            activeSection === 'users'
              ? 'bg-forest text-cream shadow-sm'
              : 'text-forest/75 hover:bg-cream hover:text-forest'
          }`}
        >
          <Users className="h-4 w-4 text-gold-light" />
          <span>Team &amp; Admin Users</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              activeSection === 'users'
                ? 'bg-white/20 text-gold-light'
                : 'bg-cream text-forest/70'
            }`}
          >
            {users.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('audit')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
            activeSection === 'audit'
              ? 'bg-forest text-cream shadow-sm'
              : 'text-forest/75 hover:bg-cream hover:text-forest'
          }`}
        >
          <ShieldCheck className="h-4 w-4 text-gold-light" />
          <span>Security &amp; Login Audit Log</span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* One-Time Dismissible Credential Summary Banner */}
      {createdCredentials && (
        <div className="relative rounded-3xl border border-[#C88A55]/40 bg-white p-5 shadow-luxury-sm sm:p-6">
          <button
            type="button"
            onClick={() => setCreatedCredentials(null)}
            aria-label="Dismiss credential summary"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-wrap items-start gap-3 pr-10">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold-light">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif text-xl font-medium text-forest">
                  New Team Credentials Ready
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                    createdCredentials.deliveredVia !== 'console'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  <Mail className="h-3 w-3" />
                  {createdCredentials.deliveredVia !== 'console'
                    ? `Welcome email sent to ${createdCredentials.email}`
                    : 'Local Dev: Email logged to server console'}
                </span>
              </div>
              <p className="mt-1 text-xs text-charcoal-muted">
                This one-time summary is shown now in case you need to share it
                directly.{' '}
                <strong className="text-forest">
                  {createdCredentials.fullName}
                </strong>{' '}
                will be required to set a personal strong password upon first
                sign-in.
              </p>

              <div className="mt-4 grid gap-3 rounded-2xl border border-forest/10 bg-cream/80 p-4 text-xs sm:grid-cols-4">
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                    Username
                  </span>
                  <span className="mt-0.5 block font-mono font-bold text-forest">
                    {createdCredentials.username}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                    Temporary Password
                  </span>
                  <span className="mt-0.5 block font-mono font-bold text-terracotta-700">
                    {createdCredentials.temporaryPassword}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                    Assigned Role
                  </span>
                  <span className="mt-0.5 block font-semibold text-forest">
                    {getRoleMeta(createdCredentials.role).label}
                  </span>
                </div>
                <div className="flex items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => void handleCopyCredentials()}
                    className="btn-primary py-2 text-xs"
                  >
                    {copiedCredentials ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-gold-light" />
                        Copy Credentials
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {activeSection === 'users' ? (
        <div className="space-y-6">
          {/* Team Users Table Card */}
          <div className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-forest">
                  Admin Team Directory
                </h2>
                <p className="mt-1 text-xs text-charcoal-muted">
                  Assign least-privilege roles and manage active access across
                  your Jungle Life operations team.
                </p>
              </div>
              <button
                type="button"
                onClick={openAddModal}
                className="btn-primary py-2 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5 text-gold-light" />
                Add New User
              </button>
            </div>

            {isLoadingUsers ? (
              <div className="mt-8 flex items-center justify-center gap-2 py-12 text-xs text-charcoal-muted">
                <Loader2 className="h-5 w-5 animate-spin text-terracotta" />
                Loading admin users...
              </div>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-forest/10 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                      <th className="pb-3 pr-4">Team Member</th>
                      <th className="pb-3 pr-4">Email</th>
                      <th className="pb-3 pr-4">Role</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 pr-4">Last Login</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-forest/8">
                    {users.map((u) => {
                      const roleMeta = getRoleMeta(u.role);
                      const isSelf = currentAdmin?.id === u.id;
                      const isPrimary =
                        Boolean(u.isPrimarySuperAdmin) ||
                        u.username === 'admin';
                      const isProtected = isSelf || isPrimary;
                      const isBusy = busyUserId === u.id;

                      return (
                        <tr
                          key={u.id}
                          className="transition-colors hover:bg-cream/60"
                        >
                          <td className="py-3.5 pr-4 align-middle">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-semibold uppercase text-gold-light">
                                {(u.fullName || u.username).slice(0, 2)}
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-forest">
                                    {u.fullName || u.username}
                                  </span>
                                  {isSelf && (
                                    <span className="rounded-full bg-cream-deep px-2 py-0.5 text-[10px] font-semibold text-forest">
                                      You
                                    </span>
                                  )}
                                  {isPrimary && (
                                    <span className="rounded-full bg-[#C88A55]/15 px-2 py-0.5 text-[10px] font-semibold text-terracotta-700">
                                      Primary
                                    </span>
                                  )}
                                </div>
                                <p className="font-mono text-[11px] text-charcoal-muted">
                                  @{u.username}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 pr-4 align-middle text-forest/85">
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 text-terracotta" />
                              {u.email || '—'}
                            </span>
                          </td>

                          <td className="py-3.5 pr-4 align-middle">
                            <span
                              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${roleMeta.badgeClass}`}
                            >
                              <Shield className="h-3 w-3 shrink-0" />
                              {roleMeta.label}
                            </span>
                          </td>

                          <td className="py-3.5 pr-4 align-middle">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                  u.status === 'suspended'
                                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    u.status === 'suspended'
                                      ? 'bg-rose-500'
                                      : 'bg-emerald-500'
                                  }`}
                                />
                                {u.status === 'suspended'
                                  ? 'Suspended'
                                  : 'Active'}
                              </span>
                              {u.mustChangePassword && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  <Lock className="h-2.5 w-2.5" />
                                  Temp password pending
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="whitespace-nowrap py-3.5 pr-4 align-middle text-[11px] text-charcoal-muted">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-forest/45" />
                              {formatLastLogin(u.lastLoginAt)}
                            </span>
                          </td>

                          <td className="py-3.5 text-right align-middle">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditModal(u)}
                                title="Edit Role / Status"
                                className="inline-flex items-center gap-1 rounded-lg border border-forest/15 px-2.5 py-1.5 text-[11px] font-medium text-forest transition-colors hover:bg-cream"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openResetPasswordModal(u)}
                                title="Reset User Password"
                                className="inline-flex items-center gap-1 rounded-lg border border-forest/15 px-2.5 py-1.5 text-[11px] font-medium text-forest transition-colors hover:bg-cream"
                              >
                                <KeyRound className="h-3.5 w-3.5 text-terracotta" />
                                Reset
                              </button>

                              <button
                                type="button"
                                disabled={isBusy || isProtected}
                                onClick={() => void handleDeleteUser(u)}
                                title={
                                  isPrimary
                                    ? 'Primary Super Admin is protected'
                                    : isSelf
                                      ? 'You cannot delete your own account'
                                      : `Delete @${u.username}`
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Role Permission Matrix Reference */}
          <div className="grid gap-4 md:grid-cols-3">
            {ADMIN_ROLE_OPTIONS.map((role) => (
              <div
                key={role.value}
                className="rounded-2xl border border-forest/10 bg-white p-5 shadow-luxury-sm"
              >
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${role.badgeClass}`}
                >
                  <Shield className="h-3 w-3" />
                  {role.label}
                </span>
                <p className="mt-2.5 text-xs leading-relaxed text-charcoal-muted">
                  {role.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <SecurityAuditLogCard refreshSignal={auditRefreshSignal} />
      )}

      {/* ==================== MODAL: ADD NEW USER ==================== */}
      <AnimatePresence>
        {addModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-admin-user-heading"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAddModalOpen(false)}
              className="absolute inset-0 bg-forest-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between gap-3 border-b border-forest/10 bg-white px-6 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold-light">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="add-admin-user-heading"
                      className="font-serif text-2xl font-medium text-forest"
                    >
                      Add New Team Member
                    </h2>
                    <p className="text-xs text-charcoal-muted">
                      User must set a personal password on first sign-in.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream-soft"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleCreateUser}
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                      Full Name *
                    </span>
                    <input
                      type="text"
                      required
                      value={newFullName}
                      onChange={(e) => setNewFullName(e.target.value)}
                      placeholder="e.g., Nimali Perera"
                      className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                      Username *
                    </span>
                    <input
                      type="text"
                      required
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="e.g., nimali"
                      className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Email Address *
                  </span>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="team@junglelifesigiriya.com"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <div>
                  <LuxurySelect
                    id="new-user-role"
                    label="Assigned Role *"
                    labelClassName="block text-xs font-semibold uppercase tracking-wider text-forest/80"
                    variant="field"
                    value={newRole}
                    options={ROLE_SELECT_OPTIONS}
                    onChange={setNewRole}
                  />
                  <p className="mt-1.5 text-[11px] text-charcoal-muted">
                    {getRoleMeta(newRole).description}
                  </p>
                </div>

                <label className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                      Temporary Password *
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewTempPassword(generateTempPassword())}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta-700 hover:underline"
                    >
                      <Sparkles className="h-3 w-3" />
                      Generate
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <input
                      type={showNewTempPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newTempPassword}
                      onChange={(e) => setNewTempPassword(e.target.value)}
                      className="w-full rounded-xl border border-forest/15 bg-cream py-2.5 pl-3.5 pr-10 font-mono text-sm font-semibold text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowNewTempPassword((prev) => !prev)
                      }
                      aria-label={
                        showNewTempPassword
                          ? 'Hide temporary password'
                          : 'Show temporary password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                    >
                      {showNewTempPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-forest/10 bg-cream/70 p-2.5">
                  {[
                    { label: '8+ characters', met: newPwdChecks.minLength },
                    { label: 'Uppercase (A-Z)', met: newPwdChecks.hasUpper },
                    { label: 'Lowercase (a-z)', met: newPwdChecks.hasLower },
                    { label: 'Number (0-9)', met: newPwdChecks.hasNumber },
                  ].map((rule) => (
                    <span
                      key={rule.label}
                      className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                        rule.met ? 'text-emerald-700' : 'text-charcoal-muted'
                      }`}
                    >
                      <Check
                        className={`h-3 w-3 shrink-0 ${
                          rule.met ? 'text-emerald-600' : 'text-forest/25'
                        }`}
                      />
                      {rule.label}
                    </span>
                  ))}
                </div>

                </div>

                {addError && (
                  <div className="shrink-0 border-t border-rose-200 bg-rose-50 px-6 py-2.5">
                    <div className="flex items-start gap-2 text-xs font-medium text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{addError}</span>
                    </div>
                  </div>
                )}

                <div className="shrink-0 border-t border-forest/10 bg-white/95 backdrop-blur px-6 py-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    className="btn-outline py-2.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addSubmitting}
                    className="btn-primary py-2.5 text-xs disabled:opacity-60"
                  >
                    {addSubmitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {addSubmitting ? 'Creating...' : 'Create User'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL: EDIT ROLE / STATUS ==================== */}
      <AnimatePresence>
        {editingUser && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-admin-user-heading"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingUser(null)}
              className="absolute inset-0 bg-forest-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between gap-3 border-b border-forest/10 bg-white px-6 py-4">
                <div className="min-w-0">
                  <h2
                    id="edit-admin-user-heading"
                    className="font-serif text-2xl font-medium text-forest"
                  >
                    Edit User Role &amp; Status
                  </h2>
                  <p className="mt-0.5 font-mono text-xs text-charcoal-muted">
                    @{editingUser.username}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream-soft"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleSaveUserEdit}
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Full Name
                  </span>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Username
                  </span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    placeholder="e.g., nimali.p"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 font-mono text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <span className="mt-1 block text-[11px] text-charcoal-muted">
                    3–30 chars: lowercase letters, numbers, underscores, or dots.
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Email
                  </span>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <LuxurySelect
                  id="edit-user-role"
                  label="Role"
                  labelClassName="block text-xs font-semibold uppercase tracking-wider text-forest/80"
                  variant="field"
                  disabled={
                    Boolean(editingUser.isPrimarySuperAdmin) ||
                    editingUser.username === 'admin' ||
                    editingUser.id === currentAdmin?.id
                  }
                  value={editRole}
                  options={ROLE_SELECT_OPTIONS}
                  onChange={setEditRole}
                />

                <LuxurySelect
                  id="edit-user-status"
                  label="Account Status"
                  labelClassName="block text-xs font-semibold uppercase tracking-wider text-forest/80"
                  variant="field"
                  disabled={
                    Boolean(editingUser.isPrimarySuperAdmin) ||
                    editingUser.username === 'admin' ||
                    editingUser.id === currentAdmin?.id
                  }
                  value={editStatus}
                  options={STATUS_SELECT_OPTIONS}
                  onChange={setEditStatus}
                />

                </div>

                {editError && (
                  <div className="shrink-0 border-t border-rose-200 bg-rose-50 px-6 py-2.5">
                    <div className="flex items-start gap-2 text-xs font-medium text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{editError}</span>
                    </div>
                  </div>
                )}

                <div className="shrink-0 border-t border-forest/10 bg-white/95 backdrop-blur px-6 py-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="btn-outline py-2.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    className="btn-primary py-2.5 text-xs disabled:opacity-60"
                  >
                    {editSubmitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {editSubmitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL: RESET USER PASSWORD ==================== */}
      <AnimatePresence>
        {resetTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-user-pwd-heading"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setResetTarget(null)}
              className="absolute inset-0 bg-forest-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between gap-3 border-b border-forest/10 bg-white px-6 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold-light">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="reset-user-pwd-heading"
                      className="font-serif text-2xl font-medium text-forest"
                    >
                      Reset User Password
                    </h2>
                    <p className="text-xs text-charcoal-muted">
                      @{resetTarget.username} &bull; Revokes active sessions
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream-soft"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleConfirmResetPassword}
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <p className="text-xs leading-relaxed text-charcoal-muted">
                  Set a new temporary strong password. This immediately logs out{' '}
                  <strong className="text-forest">
                    {resetTarget.fullName || resetTarget.username}
                  </strong>{' '}
                  and forces a password change on next sign-in.
                </p>

                <label className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                      New Temporary Password
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setResetTempPassword(generateTempPassword())
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta-700 hover:underline"
                    >
                      <Sparkles className="h-3 w-3" />
                      Generate
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <input
                      type={showResetTempPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={resetTempPassword}
                      onChange={(e) => setResetTempPassword(e.target.value)}
                      className="w-full rounded-xl border border-forest/15 bg-cream py-2.5 pl-3.5 pr-10 font-mono text-sm font-semibold text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowResetTempPassword((prev) => !prev)
                      }
                      aria-label={
                        showResetTempPassword
                          ? 'Hide temporary password'
                          : 'Show temporary password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                    >
                      {showResetTempPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-forest/10 bg-cream/70 p-2.5">
                  {[
                    { label: '8+ characters', met: resetPwdChecks.minLength },
                    { label: 'Uppercase (A-Z)', met: resetPwdChecks.hasUpper },
                    { label: 'Lowercase (a-z)', met: resetPwdChecks.hasLower },
                    { label: 'Number (0-9)', met: resetPwdChecks.hasNumber },
                  ].map((rule) => (
                    <span
                      key={rule.label}
                      className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                        rule.met ? 'text-emerald-700' : 'text-charcoal-muted'
                      }`}
                    >
                      <Check
                        className={`h-3 w-3 shrink-0 ${
                          rule.met ? 'text-emerald-600' : 'text-forest/25'
                        }`}
                      />
                      {rule.label}
                    </span>
                  ))}
                </div>

                </div>

                {resetError && (
                  <div className="shrink-0 border-t border-rose-200 bg-rose-50 px-6 py-2.5">
                    <div className="flex items-start gap-2 text-xs font-medium text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{resetError}</span>
                    </div>
                  </div>
                )}

                <div className="shrink-0 border-t border-forest/10 bg-white/95 backdrop-blur px-6 py-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="btn-outline py-2.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="btn-primary py-2.5 text-xs disabled:opacity-60"
                  >
                    {resetSubmitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {resetSubmitting ? 'Resetting...' : 'Set Temporary Password'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
