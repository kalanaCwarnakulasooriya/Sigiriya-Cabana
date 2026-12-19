import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarDays,
  Home,
  Images,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { ChangePasswordModal } from '@/components/admin/ChangePasswordModal';
import { useAdminAuth } from '@/context/AdminAuthContext';
import {
  getDefaultAdminRoute,
  getRoleMeta,
  hasRoleAccess,
} from '@/utils/rbac';
import type { AdminRole } from '@/types';

interface AdminNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end: boolean;
  allowedRoles: readonly AdminRole[];
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    label: 'Dashboard',
    to: '/admin',
    icon: LayoutDashboard,
    end: true,
    allowedRoles: ['super_admin', 'reservation_manager'],
  },
  {
    label: 'Cabanas',
    to: '/admin/cabanas',
    icon: Home,
    end: false,
    allowedRoles: ['super_admin', 'reservation_manager'],
  },
  {
    label: 'Bookings & Calendar',
    to: '/admin/bookings',
    icon: CalendarDays,
    end: false,
    allowedRoles: ['super_admin', 'reservation_manager'],
  },
  {
    label: 'Attractions & Add-ons',
    to: '/admin/experiences',
    icon: Sparkles,
    end: false,
    allowedRoles: ['super_admin', 'content_editor'],
  },
  {
    label: 'Gallery',
    to: '/admin/gallery',
    icon: Images,
    end: false,
    allowedRoles: ['super_admin', 'content_editor'],
  },
  {
    label: 'Settings',
    to: '/admin/settings',
    icon: Settings,
    end: false,
    allowedRoles: ['super_admin'],
  },
  {
    label: 'Users & Security',
    to: '/admin/security',
    icon: ShieldCheck,
    end: false,
    allowedRoles: ['super_admin'],
  },
];

export function AdminLayout() {
  const { admin, logout, clearSession } = useAdminAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const visibleNavItems = ADMIN_NAV_ITEMS.filter((item) =>
    hasRoleAccess(admin?.role, item.allowedRoles)
  );
  const roleMeta = getRoleMeta(admin?.role);
  const defaultRoute = getDefaultAdminRoute(admin?.role);
  const mustChangePassword = Boolean(admin?.mustChangePassword);

  const handleSignOut = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const handlePasswordChanged = () => {
    setPasswordModalOpen(false);
    navigate('/admin/login?passwordChanged=1', {
      replace: true,
      state: { passwordChanged: true },
    });
    clearSession();
  };

  const renderSidebarContent = (onNavClick?: () => void) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link to={defaultRoute} onClick={onNavClick} className="block">
          <BrandLogo variant="light" size="sm" />
        </Link>

        <p className="mt-8 px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-light/70">
          Property Console
        </p>

        <nav className="mt-3 space-y-1.5">
          {visibleNavItems.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onNavClick}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white/15 text-gold-light shadow-sm'
                    : 'text-cream/75 hover:bg-white/5 hover:text-cream'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-1.5 border-t border-white/10 pt-4">
        <div className="mb-3 flex items-start gap-2.5 rounded-xl bg-white/5 px-3.5 py-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-light">
            <Shield className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-cream">
              {admin?.fullName || admin?.username || 'admin'}
            </p>
            <span
              className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${roleMeta.sidebarBadgeClass}`}
            >
              {roleMeta.label}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onNavClick?.();
            setPasswordModalOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-cream/80 transition-colors hover:bg-white/5 hover:text-gold-light"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Change Password
        </button>

        <Link
          to="/"
          onClick={onNavClick}
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-cream/75 transition-colors hover:bg-white/5 hover:text-cream"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          View Public Site
        </Link>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-terracotta-300 transition-colors hover:bg-white/5 hover:text-terracotta-200"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-cream text-charcoal">
      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 bg-forest p-6 text-cream lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 z-50 bg-forest-950/65 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 bg-forest p-6 text-cream shadow-2xl lg:hidden"
            >
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close admin sidebar"
                className="absolute right-4 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-cream hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
              {renderSidebarContent(() => setMobileNavOpen(false))}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-forest/10 bg-white/95 px-4 py-3.5 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-forest/15 text-forest hover:bg-cream-soft"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandLogo variant="dark" size="sm" showSubtext={false} />
          </div>

          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            aria-label="Change password"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-forest/15 text-forest hover:bg-cream-soft"
          >
            <KeyRound className="h-4 w-4" />
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10">
          <Outlet />
        </main>
      </div>

      {/* Change Password Modal (also enforces first-login personal password setup) */}
      <ChangePasswordModal
        isOpen={passwordModalOpen || mustChangePassword}
        forced={mustChangePassword}
        onClose={() => setPasswordModalOpen(false)}
        onPasswordChanged={handlePasswordChanged}
      />
    </div>
  );
}
