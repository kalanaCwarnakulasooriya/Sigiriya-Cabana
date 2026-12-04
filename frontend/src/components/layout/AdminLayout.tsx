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
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { ChangePasswordModal } from '@/components/admin/ChangePasswordModal';
import { useAdminAuth } from '@/context/AdminAuthContext';

const ADMIN_NAV_ITEMS = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Cabanas', to: '/admin/cabanas', icon: Home, end: false },
  {
    label: 'Bookings & Calendar',
    to: '/admin/bookings',
    icon: CalendarDays,
    end: false,
  },
  {
    label: 'Attractions & Add-ons',
    to: '/admin/experiences',
    icon: Sparkles,
    end: false,
  },
  { label: 'Gallery', to: '/admin/gallery', icon: Images, end: false },
  { label: 'Settings', to: '/admin/settings', icon: Settings, end: false },
];

export function AdminLayout() {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const handleSignOut = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const renderSidebarContent = (onNavClick?: () => void) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link to="/admin" onClick={onNavClick} className="block">
          <BrandLogo variant="light" />
        </Link>

        <p className="mt-8 px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-light/70">
          Property Console
        </p>

        <nav className="mt-3 space-y-1.5">
          {ADMIN_NAV_ITEMS.map(({ label, to, icon: Icon, end }) => (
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
        <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-white/5 px-3.5 py-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/20 text-gold-light">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-cream">
              {admin?.username || 'admin'}
            </p>
            <p className="text-[10px] text-cream/60">Property Administrator</p>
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
    <div className="flex min-h-screen bg-cream text-charcoal">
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
            <BrandLogo variant="dark" showSubtext={false} />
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

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </div>
  );
}
