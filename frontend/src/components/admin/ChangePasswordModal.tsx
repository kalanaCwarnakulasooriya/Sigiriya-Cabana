import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';
import { changeAdminPassword } from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import {
  checkPasswordStrength,
  getPasswordPolicyError,
} from '@/utils/passwordPolicy';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPasswordChanged?: () => void;
  forced?: boolean;
}

export function ChangePasswordModal({
  isOpen,
  onClose,
  onPasswordChanged,
  forced = false,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  const strength = checkPasswordStrength(newPassword);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setIsRedirecting(false);
    setError(null);
    setSuccessMsg(null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRedirecting && !forced) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isRedirecting, forced, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isRedirecting) return;
    setError(null);
    setSuccessMsg(null);

    if (!currentPassword || !newPassword) {
      setError('All password fields are required.');
      return;
    }

    const policyError = getPasswordPolicyError(newPassword);
    if (policyError) {
      setError(policyError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await changeAdminPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setIsRedirecting(true);
      setSuccessMsg(
        'Password updated successfully. Redirecting to sign in...'
      );

      redirectTimerRef.current = window.setTimeout(() => {
        redirectTimerRef.current = null;
        onPasswordChanged?.();
      }, 1200);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Failed to update password. Try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const ruleItems = [
    { label: '8+ characters', met: strength.minLength },
    { label: 'Uppercase (A-Z)', met: strength.hasUpper },
    { label: 'Lowercase (a-z)', met: strength.hasLower },
    { label: 'Number (0-9)', met: strength.hasNumber },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!forced && !isRedirecting) onClose();
            }}
            className="absolute inset-0 bg-forest-950/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-forest/10 bg-white px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold-light">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="change-password-title"
                    className="font-serif text-2xl font-medium text-forest"
                  >
                    {forced ? 'Set Your Personal Password' : 'Change Password'}
                  </h2>
                  <p className="text-xs text-charcoal-muted">
                    {forced
                      ? 'First-login security setup required'
                      : 'Update your Jungle Life admin console credentials'}
                  </p>
                </div>
              </div>
              {!forced && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream-soft"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {forced && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                    Your account was provisioned with a temporary password. Enter
                    your temporary password below and choose a strong personal
                    password to activate full console access.
                  </div>
                )}
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Current Password
                </span>
                <div className="relative mt-1">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-xl border border-forest/15 bg-cream py-2.5 pl-3.5 pr-10 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    aria-label={
                      showCurrentPassword
                        ? 'Hide current password'
                        : 'Show current password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  New Strong Password
                </span>
                <div className="relative mt-1">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, upper, lower & number"
                    className="w-full rounded-xl border border-forest/15 bg-cream py-2.5 pl-3.5 pr-10 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword
                        ? 'Hide new password'
                        : 'Show new password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              {/* Strong Password Policy Checklist */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-forest/10 bg-cream/70 p-2.5">
                {ruleItems.map((rule) => (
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

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Confirm New Password
                </span>
                <div className="relative mt-1">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-forest/15 bg-cream py-2.5 pl-3.5 pr-10 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              </div>

              {error && (
                <div className="shrink-0 border-t border-rose-200 bg-rose-50 px-6 py-2.5">
                  <div className="flex items-start gap-2 text-xs font-medium text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                </div>
              )}

              {successMsg && (
                <div className="shrink-0 border-t border-emerald-200 bg-emerald-50 px-6 py-2.5">
                  <div className="flex items-start gap-2 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                </div>
              )}

              <div className="shrink-0 border-t border-forest/10 bg-white/95 backdrop-blur px-6 py-4 flex justify-end gap-3">
                {!forced && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-outline py-2.5 text-xs"
                  >
                    Close
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting || isRedirecting}
                  className="btn-primary py-2.5 text-xs disabled:opacity-60"
                >
                  {(isSubmitting || isRedirecting) && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {isRedirecting
                    ? 'Redirecting...'
                    : isSubmitting
                      ? 'Updating...'
                      : 'Update Password'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
