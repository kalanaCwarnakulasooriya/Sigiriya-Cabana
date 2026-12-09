import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import {
  HumanVerificationWidget,
  type HumanVerificationValue,
} from '@/components/admin/HumanVerificationWidget';
import {
  completeFirstLoginPassword,
  requestPasswordResetOtp,
  resetAdminPassword,
} from '@/api/adminEndpoints';
import {
  extractApiErrorDetails,
  extractApiErrorMessage,
} from '@/api/client';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { getDefaultAdminRoute } from '@/utils/rbac';
import {
  checkPasswordStrength,
  getPasswordPolicyError,
} from '@/utils/passwordPolicy';

const EMPTY_VERIFICATION: HumanVerificationValue = {
  challengeToken: '',
  challengeAnswer: '',
  honeypot: '',
  isReady: false,
};

const formatCountdown = (seconds: number): string => {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export function AdminLoginPage() {
  const { admin, isAuthenticated, isLoading, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Main Sign-In state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verification, setVerification] =
    useState<HumanVerificationValue>(EMPTY_VERIFICATION);
  const [loginChallengeKey, setLoginChallengeKey] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginSuccessNote, setLoginSuccessNote] = useState<string | null>(() => {
    const routeState = location.state as { passwordChanged?: boolean } | null;
    const params = new URLSearchParams(location.search);
    if (
      routeState?.passwordChanged ||
      params.get('passwordChanged') === '1'
    ) {
      return 'Password updated successfully. Please sign in with your new password.';
    }
    return null;
  });
  const [lockedUntilMs, setLockedUntilMs] = useState<number | null>(null);
  const [lockSecondsRemaining, setLockSecondsRemaining] = useState<number>(0);

  // First-Time Sign-In Mandatory Password Setup state
  const [firstLoginAccount, setFirstLoginAccount] = useState<{
    username: string;
    fullName?: string;
  } | null>(null);
  const [firstLoginNewPassword, setFirstLoginNewPassword] = useState('');
  const [firstLoginConfirmPassword, setFirstLoginConfirmPassword] =
    useState('');
  const [showFirstLoginPassword, setShowFirstLoginPassword] = useState(false);
  const [showFirstLoginConfirmPassword, setShowFirstLoginConfirmPassword] =
    useState(false);
  const [firstLoginSubmitting, setFirstLoginSubmitting] = useState(false);
  const [firstLoginError, setFirstLoginError] = useState<string | null>(null);

  // 2-Step Forgot Password Modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<1 | 2>(1);
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoveryVerification, setRecoveryVerification] =
    useState<HumanVerificationValue>(EMPTY_VERIFICATION);
  const [recoveryChallengeKey, setRecoveryChallengeKey] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] =
    useState(false);
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoveryInfo, setRecoveryInfo] = useState<string | null>(null);
  const [recoveryDevNotice, setRecoveryDevNotice] = useState<string | null>(
    null
  );

  const requestedFrom = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (!isLoading && isAuthenticated && admin) {
      const target =
        requestedFrom && requestedFrom !== '/admin'
          ? requestedFrom
          : getDefaultAdminRoute(admin.role);
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, isLoading, admin, navigate, requestedFrom]);

  // Live lockout countdown ticker
  useEffect(() => {
    if (!lockedUntilMs) {
      setLockSecondsRemaining(0);
      return;
    }

    const updateRemaining = () => {
      const remaining = Math.ceil((lockedUntilMs - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockedUntilMs(null);
        setLockSecondsRemaining(0);
        setError(null);
      } else {
        setLockSecondsRemaining(remaining);
      }
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntilMs]);

  const handleLoginVerificationChange = useCallback(
    (val: HumanVerificationValue) => {
      setVerification(val);
    },
    []
  );

  const handleRecoveryVerificationChange = useCallback(
    (val: HumanVerificationValue) => {
      setRecoveryVerification(val);
    },
    []
  );

  const isLocked = lockSecondsRemaining > 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoginSuccessNote(null);

    if (isLocked) {
      return;
    }

    if (!username.trim() || !password) {
      setError('Please enter both username/email and password.');
      return;
    }

    if (!verification.isReady) {
      setError('Please complete the human verification check to continue.');
      return;
    }

    setIsSubmitting(true);
    try {
      const outcome = await login({
        username: username.trim(),
        password,
        challengeToken: verification.challengeToken,
        challengeAnswer: verification.challengeAnswer,
        honeypot: verification.honeypot,
      });

      if (outcome.requiresPasswordChange) {
        setFirstLoginAccount({
          username: outcome.username,
          fullName: outcome.fullName,
        });
        setFirstLoginNewPassword('');
        setFirstLoginConfirmPassword('');
        setShowFirstLoginPassword(false);
        setShowFirstLoginConfirmPassword(false);
        setFirstLoginError(null);
        setPassword('');
      }
    } catch (err) {
      const details = extractApiErrorDetails<{
        lockedUntil?: string;
        remainingSeconds?: number;
      }>(err);

      if (details?.lockedUntil) {
        const parsedLockUntil = new Date(details.lockedUntil).getTime();
        if (Number.isFinite(parsedLockUntil) && parsedLockUntil > Date.now()) {
          setLockedUntilMs(parsedLockUntil);
        }
      }

      setError(
        extractApiErrorMessage(
          err,
          'Invalid credentials or unable to reach the server.'
        )
      );
      // Always refresh single-use challenge after any failed attempt
      setLoginChallengeKey((k) => k + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForgotModal = () => {
    setForgotOpen(true);
    setRecoveryStep(1);
    setRecoveryIdentifier(username.trim());
    setOtpCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowResetNewPassword(false);
    setShowResetConfirmPassword(false);
    setRecoveryError(null);
    setRecoveryInfo(null);
    setRecoveryDevNotice(null);
    setRecoveryChallengeKey((k) => k + 1);
  };

  const closeForgotModal = () => {
    setForgotOpen(false);
    setShowResetNewPassword(false);
    setShowResetConfirmPassword(false);
    setRecoveryError(null);
  };

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    setRecoveryInfo(null);
    setRecoveryDevNotice(null);

    if (!recoveryIdentifier.trim()) {
      setRecoveryError('Please enter your admin username or email address.');
      return;
    }

    if (!recoveryVerification.isReady) {
      setRecoveryError('Please complete the human verification challenge.');
      return;
    }

    setRecoverySubmitting(true);
    try {
      const res = await requestPasswordResetOtp({
        identifier: recoveryIdentifier.trim(),
        challengeToken: recoveryVerification.challengeToken,
        challengeAnswer: recoveryVerification.challengeAnswer,
        honeypot: recoveryVerification.honeypot,
      });
      setRecoveryInfo(res.message);
      setRecoveryDevNotice(res.devNotice || null);
      setRecoveryStep(2);
    } catch (err) {
      setRecoveryError(
        extractApiErrorMessage(err, 'Unable to issue verification code.')
      );
      setRecoveryChallengeKey((k) => k + 1);
    } finally {
      setRecoverySubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setRecoveryError('Please enter the 6-digit verification code.');
      return;
    }

    const policyError = getPasswordPolicyError(newPassword);
    if (policyError) {
      setRecoveryError(policyError);
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setRecoveryError('New password and confirmation do not match.');
      return;
    }

    setRecoverySubmitting(true);
    try {
      const msg = await resetAdminPassword({
        identifier: recoveryIdentifier.trim(),
        otp: otpCode.trim(),
        newPassword,
      });
      setLockedUntilMs(null);
      setError(null);
      setPassword('');
      setUsername(recoveryIdentifier.trim());
      setLoginSuccessNote(
        msg || 'Password reset successfully. Sign in with your new password.'
      );
      setLoginChallengeKey((k) => k + 1);
      setForgotOpen(false);
    } catch (err) {
      setRecoveryError(
        extractApiErrorMessage(err, 'Failed to reset password.')
      );
    } finally {
      setRecoverySubmitting(false);
    }
  };

  const handleFirstLoginPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFirstLoginError(null);

    const policyErr = getPasswordPolicyError(firstLoginNewPassword);
    if (policyErr) {
      setFirstLoginError(policyErr);
      return;
    }

    if (firstLoginNewPassword !== firstLoginConfirmPassword) {
      setFirstLoginError('New password and confirmation do not match.');
      return;
    }

    setFirstLoginSubmitting(true);
    try {
      const message = await completeFirstLoginPassword(firstLoginNewPassword);
      const targetUsername = firstLoginAccount?.username || username.trim();
      setFirstLoginAccount(null);
      setFirstLoginNewPassword('');
      setFirstLoginConfirmPassword('');
      setFirstLoginError(null);
      setUsername(targetUsername);
      setPassword('');
      setError(null);
      setLoginSuccessNote(
        message ||
          'Your new password is set. Please sign in with your new password to continue.'
      );
      setLoginChallengeKey((k) => k + 1);
    } catch (err) {
      setFirstLoginError(
        extractApiErrorMessage(err, 'Unable to update your password.')
      );
    } finally {
      setFirstLoginSubmitting(false);
    }
  };

  const firstLoginStrength = checkPasswordStrength(firstLoginNewPassword);
  const firstLoginPolicyRules = [
    { label: '8+ characters', met: firstLoginStrength.minLength },
    { label: 'Uppercase (A-Z)', met: firstLoginStrength.hasUpper },
    { label: 'Lowercase (a-z)', met: firstLoginStrength.hasLower },
    { label: 'Number (0-9)', met: firstLoginStrength.hasNumber },
  ];

  const resetStrength = checkPasswordStrength(newPassword);
  const resetPolicyRules = [
    { label: '8+ characters', met: resetStrength.minLength },
    { label: 'Uppercase (A-Z)', met: resetStrength.hasUpper },
    { label: 'Lowercase (a-z)', met: resetStrength.hasLower },
    { label: 'Number (0-9)', met: resetStrength.hasNumber },
  ];

  const securityHighlights = [
    {
      icon: RefreshCw,
      label: 'HttpOnly Session Rotation',
    },
    {
      icon: ShieldCheck,
      label: 'Role-Based Access',
    },
    {
      icon: ScrollText,
      label: 'Audit Trail',
    },
  ] as const;

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-x-hidden bg-forest px-4 py-6 sm:px-6 lg:h-screen lg:overflow-hidden lg:px-8 lg:py-0">
      {/* Subtle decorative warm gold glow on deep forest backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/4 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-[#C88A55]/14 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-[#C88A55]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-12 left-1/2 hidden w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[#C88A55]/15 to-transparent lg:block"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl lg:grid lg:grid-cols-2 lg:items-center lg:gap-12">
        {/* Compact Mobile / Tablet Top Brand Header (< lg) */}
        <div className="mb-5 flex justify-center lg:hidden">
          <Link to="/" aria-label="Return to Jungle Life website">
            <BrandLogo variant="light" layout="stacked" size="sm" />
          </Link>
        </div>

        {/* Left Column — Desktop Brand Showcase (lg+) */}
        <motion.aside
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className="hidden lg:flex lg:flex-col lg:items-center lg:justify-center lg:px-6 lg:text-center"
        >
          <Link
            to="/"
            aria-label="Return to Jungle Life website"
            className="group transition-opacity hover:opacity-95"
          >
            <BrandLogo variant="light" layout="stacked" size="lg" />
          </Link>

          <div
            aria-hidden="true"
            className="my-7 h-px w-28 bg-gradient-to-r from-transparent via-[#C88A55]/60 to-transparent"
          />

          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C88A55]">
            Operations Portal
          </p>
          <p className="mt-2.5 max-w-md font-serif text-lg leading-relaxed text-[#F5F2EB]/90">
            Sigiriya Eco-Luxury Cabanas &bull; Operations &amp; Reservations
            Console
          </p>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#F5F2EB]/60">
            Private property management suite for sanctuary bookings, curated
            experiences, and team security.
          </p>

          {/* Quiet Security Highlights */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {securityHighlights.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-[#F5F2EB]/12 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-[#F5F2EB]/80 backdrop-blur-sm"
              >
                <Icon className="h-3.5 w-3.5 text-[#C88A55]" />
                {label}
              </span>
            ))}
          </div>
        </motion.aside>

        {/* Right Column — Admin Sign In Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto w-full max-w-md"
        >
          <div className="rounded-3xl border border-[#C88A55]/25 bg-cream p-6 shadow-2xl sm:p-7 lg:max-h-[calc(100vh-2.5rem)] lg:overflow-y-auto">
          {firstLoginAccount ? (
            /* ==================== FIRST-TIME SIGN-IN: SET NEW PASSWORD ==================== */
            <div>
              <div className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-forest text-gold-light shadow-luxury-sm">
                  <KeyRound className="h-5 w-5" />
                </div>
                <span className="eyebrow-label mt-3">
                  Mandatory Security Setup
                </span>
                <h1 className="mt-1 font-serif text-2xl font-medium text-forest sm:text-[1.75rem]">
                  First-Time Sign-In: Set Your New Password
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal-muted">
                  Welcome{' '}
                  <strong className="text-forest">
                    {firstLoginAccount.fullName || firstLoginAccount.username}
                  </strong>{' '}
                  (<span className="font-mono">@{firstLoginAccount.username}</span>
                  ). Replace your temporary password with a strong personal
                  password before signing in.
                </p>
              </div>

              <form
                onSubmit={handleFirstLoginPasswordSubmit}
                className="mt-5 space-y-3.5"
              >
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    New Strong Password
                  </span>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
                    <input
                      type={showFirstLoginPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={firstLoginNewPassword}
                      onChange={(e) =>
                        setFirstLoginNewPassword(e.target.value)
                      }
                      placeholder="Min 8 chars, upper, lower & number"
                      className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-10 pr-10 text-sm text-forest focus:border-terracotta focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowFirstLoginPassword((prev) => !prev)
                      }
                      aria-label={
                        showFirstLoginPassword
                          ? 'Hide password'
                          : 'Show password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                    >
                      {showFirstLoginPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-forest/10 bg-white p-2.5">
                  {firstLoginPolicyRules.map((rule) => (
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
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
                    <input
                      type={
                        showFirstLoginConfirmPassword ? 'text' : 'password'
                      }
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={firstLoginConfirmPassword}
                      onChange={(e) =>
                        setFirstLoginConfirmPassword(e.target.value)
                      }
                      placeholder="Re-enter your new password"
                      className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-10 pr-10 text-sm text-forest focus:border-terracotta focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowFirstLoginConfirmPassword((prev) => !prev)
                      }
                      aria-label={
                        showFirstLoginConfirmPassword
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                    >
                      {showFirstLoginConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                {firstLoginError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{firstLoginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={firstLoginSubmitting}
                  className="btn-primary mt-1 w-full py-2.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {firstLoginSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {firstLoginSubmitting
                    ? 'Saving New Password...'
                    : 'Save New Password & Continue'}
                </button>
              </form>

              <div className="mt-4 border-t border-forest/10 pt-3.5 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setFirstLoginAccount(null);
                    setFirstLoginError(null);
                    setLoginChallengeKey((k) => k + 1);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-forest/75 transition-colors hover:text-terracotta-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign In
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-forest text-gold-light shadow-luxury-sm">
                  <Lock className="h-5 w-5" />
                </div>
                <span className="eyebrow-label mt-3">
                  Jungle Life &bull; Sigiriya Console
                </span>
                <h1 className="mt-1 font-serif text-2xl font-medium text-forest sm:text-[1.75rem]">
                  Admin Sign In
                </h1>
              </div>

              {loginSuccessNote && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{loginSuccessNote}</span>
                </div>
              )}

              {isLocked && (
                <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div className="flex-1">
                      <p className="font-semibold">
                        Account Temporarily Locked
                      </p>
                      <p className="mt-0.5 leading-relaxed text-amber-800">
                        Too many failed attempts. Please wait before trying
                        again or use password recovery.
                      </p>
                      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-900">
                        <Clock className="h-3 w-3" />
                        Unlocks in {formatCountdown(lockSecondsRemaining)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Username or Email
                  </span>
                  <div className="relative mt-1">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
                    <input
                      type="text"
                      autoComplete="username"
                      required
                      disabled={isLocked}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin"
                      className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-10 pr-3.5 text-sm text-forest focus:border-terracotta focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </label>

                <label className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                      Password
                    </span>
                    <button
                      type="button"
                      onClick={openForgotModal}
                      className="text-[11px] font-semibold text-terracotta-700 transition-colors hover:text-forest hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={isLocked}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-10 pr-10 text-sm text-forest focus:border-terracotta focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                {/* Offline Human Verification Widget */}
                <HumanVerificationWidget
                  refreshKey={loginChallengeKey}
                  disabled={isSubmitting || isLocked}
                  onChange={handleLoginVerificationChange}
                />

                {error && !isLocked && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || isLocked || !verification.isReady}
                  className="btn-primary mt-1 w-full py-2.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {isLocked
                    ? `Locked (${formatCountdown(lockSecondsRemaining)})`
                    : isSubmitting
                      ? 'Signing In...'
                      : 'Sign In to Dashboard'}
                </button>
              </form>

              <div className="mt-4 border-t border-forest/10 pt-3.5 text-center">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-forest/75 transition-colors hover:text-terracotta-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Public Website
                </Link>
              </div>
            </>
          )}
          </div>
        </motion.div>
      </div>

      {/* 2-Step Forgot Password Recovery Modal */}
      <AnimatePresence>
        {forgotOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-password-heading"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeForgotModal}
              className="absolute inset-0 bg-forest-950/75 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#C88A55]/30 bg-cream shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between gap-3 border-b border-forest/10 bg-white px-6 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold-light">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-terracotta-700">
                      Step {recoveryStep} of 2
                    </span>
                    <h2
                      id="forgot-password-heading"
                      className="font-serif text-2xl font-medium text-forest"
                    >
                      {recoveryStep === 1
                        ? 'Password Recovery'
                        : 'Enter 6-Digit OTP'}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeForgotModal}
                  aria-label="Close password recovery modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream-soft"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {recoveryStep === 1 ? (
                <form
                  onSubmit={handleRequestOtp}
                  className="flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                    <p className="text-xs leading-relaxed text-charcoal-muted">
                      Enter your admin username or email address and complete
                      the verification check. A 6-digit one-time code valid for
                      10 minutes will be sent.
                    </p>

                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                        Admin Username or Email
                      </span>
                      <div className="relative mt-1.5">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
                        <input
                          type="text"
                          required
                          value={recoveryIdentifier}
                          onChange={(e) => setRecoveryIdentifier(e.target.value)}
                          placeholder="admin or reservations@junglelifesigiriya.com"
                          className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-10 pr-3.5 text-sm text-forest focus:border-terracotta focus:outline-none"
                        />
                      </div>
                    </label>

                    <HumanVerificationWidget
                      refreshKey={recoveryChallengeKey}
                      disabled={recoverySubmitting}
                      onChange={handleRecoveryVerificationChange}
                    />
                  </div>

                  {recoveryError && (
                    <div className="shrink-0 border-t border-rose-200 bg-rose-50 px-6 py-2.5">
                      <div className="flex items-start gap-2 text-xs font-medium text-rose-700">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{recoveryError}</span>
                      </div>
                    </div>
                  )}

                  <div className="shrink-0 border-t border-forest/10 bg-white/95 backdrop-blur px-6 py-4 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={closeForgotModal}
                      className="btn-outline py-2.5 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        recoverySubmitting || !recoveryVerification.isReady
                      }
                      className="btn-primary py-2.5 text-xs disabled:opacity-60"
                    >
                      {recoverySubmitting && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      {recoverySubmitting ? 'Sending Code...' : 'Send 6-Digit OTP'}
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={handleResetPassword}
                  className="flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                    {recoveryInfo && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                        <p className="font-medium">{recoveryInfo}</p>
                        {recoveryDevNotice && (
                          <p className="mt-1 font-mono text-[11px] text-emerald-900/90">
                            {recoveryDevNotice}
                          </p>
                        )}
                      </div>
                    )}

                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                        6-Digit Verification Code
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) =>
                          setOtpCode(
                            e.target.value.replace(/\D/g, '').slice(0, 6)
                          )
                        }
                        placeholder="000000"
                        className="mt-1 w-full rounded-xl border border-forest/20 bg-white px-4 py-2.5 text-center font-mono text-lg font-bold tracking-[0.35em] text-forest focus:border-terracotta focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                        New Strong Password
                      </span>
                      <div className="relative mt-1">
                        <input
                          type={showResetNewPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 8 chars, upper, lower & number"
                          className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-3.5 pr-10 text-sm text-forest focus:border-terracotta focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowResetNewPassword((prev) => !prev)
                          }
                          aria-label={
                            showResetNewPassword
                              ? 'Hide new password'
                              : 'Show new password'
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                        >
                          {showResetNewPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </label>

                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-forest/10 bg-white p-2.5">
                      {resetPolicyRules.map((rule) => (
                        <span
                          key={rule.label}
                          className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                            rule.met
                              ? 'text-emerald-700'
                              : 'text-charcoal-muted'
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
                          type={showResetConfirmPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          className="w-full rounded-xl border border-forest/15 bg-white py-2.5 pl-3.5 pr-10 text-sm text-forest focus:border-terracotta focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowResetConfirmPassword((prev) => !prev)
                          }
                          aria-label={
                            showResetConfirmPassword
                              ? 'Hide confirm password'
                              : 'Show confirm password'
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted transition-colors hover:text-forest focus:outline-none focus-visible:text-forest"
                        >
                          {showResetConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </label>
                  </div>

                  {recoveryError && (
                    <div className="shrink-0 border-t border-rose-200 bg-rose-50 px-6 py-2.5">
                      <div className="flex items-start gap-2 text-xs font-medium text-rose-700">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{recoveryError}</span>
                      </div>
                    </div>
                  )}

                  <div className="shrink-0 border-t border-forest/10 bg-white/95 backdrop-blur px-6 py-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryStep(1);
                        setRecoveryError(null);
                        setRecoveryChallengeKey((k) => k + 1);
                      }}
                      className="text-xs font-semibold text-forest/75 hover:text-forest hover:underline"
                    >
                      &larr; Request New Code
                    </button>

                    <button
                      type="submit"
                      disabled={recoverySubmitting}
                      className="btn-primary py-2.5 text-xs disabled:opacity-60"
                    >
                      {recoverySubmitting && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      {recoverySubmitting ? 'Resetting...' : 'Reset Password'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
