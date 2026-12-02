import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, Menu, Phone, X } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { CurrencySwitcher } from '@/components/common/CurrencySwitcher';
import { useSettings } from '@/context/SettingsContext';
import { useBookingModal } from '@/context/BookingModalContext';

interface NavLinkItem {
  label: string;
  sectionId: string;
}

const NAV_LINKS: NavLinkItem[] = [
  { label: 'Home', sectionId: 'home' },
  { label: 'Our Cabanas', sectionId: 'cabanas' },
  { label: 'Experiences', sectionId: 'experiences' },
  { label: 'Gallery', sectionId: 'gallery' },
  { label: 'Contact', sectionId: 'contact' },
];

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { settings } = useSettings();
  const { openBookingModal } = useBookingModal();
  const location = useLocation();
  const navigate = useNavigate();

  const isHomePage = location.pathname === '/';
  const useLightTheme = isHomePage && !isScrolled;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 36);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  // Smoothly scroll when navigating to a hash from another route
  useEffect(() => {
    if (location.pathname === '/' && location.hash) {
      const targetId = location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  }, [location]);

  const handleNavClick = (sectionId: string) => {
    setIsMobileMenuOpen(false);

    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.replaceState(null, '', `/#${sectionId}`);
        return;
      }
    }

    navigate(`/#${sectionId}`);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
          useLightTheme
            ? 'bg-gradient-to-b from-forest-950/70 via-forest-950/35 to-transparent py-4'
            : 'border-b border-forest/10 bg-cream/95 py-3 shadow-luxury-sm backdrop-blur-md'
        }`}
      >
        <div className="container-luxury flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link
            to="/"
            onClick={(e) => {
              if (location.pathname === '/') {
                e.preventDefault();
                handleNavClick('home');
              }
            }}
            aria-label="Sigiriya Cabana Home"
            className="focus:outline-none"
          >
            <BrandLogo variant={useLightTheme ? 'light' : 'dark'} />
          </Link>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 lg:flex"
          >
            {NAV_LINKS.map((item) => (
              <button
                key={item.sectionId}
                type="button"
                onClick={() => handleNavClick(item.sectionId)}
                className={`group relative py-1 text-sm font-medium tracking-wide transition-colors duration-200 ${
                  useLightTheme
                    ? 'text-cream/90 hover:text-white'
                    : 'text-forest/80 hover:text-forest'
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100 ${
                    useLightTheme ? 'bg-gold-light' : 'bg-terracotta'
                  }`}
                />
              </button>
            ))}
          </nav>

          {/* Desktop Right Controls: Currency Switcher + Book Now CTA */}
          <div className="hidden items-center gap-3 lg:flex">
            <CurrencySwitcher
              variant={useLightTheme ? 'light' : 'dark'}
              layoutGroupId="desktop-currency-pill"
            />
            <button
              type="button"
              onClick={() => openBookingModal()}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium tracking-wide transition-all duration-300 active:scale-[0.98] ${
                useLightTheme
                  ? 'bg-terracotta text-white shadow-gold-glow hover:bg-terracotta-600'
                  : 'bg-forest text-cream shadow-luxury-sm hover:bg-forest-700'
              }`}
            >
              <CalendarCheck className="h-4 w-4" />
              Book Now
            </button>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <CurrencySwitcher
              variant={useLightTheme ? 'light' : 'dark'}
              layoutGroupId="mobile-topbar-currency-pill"
            />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                useLightTheme
                  ? 'border-white/25 bg-white/10 text-cream hover:bg-white/20'
                  : 'border-forest/15 bg-white text-forest hover:bg-cream-soft'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              key="mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-50 bg-forest-950/60 backdrop-blur-sm lg:hidden"
            />

            <motion.aside
              key="mobile-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              aria-label="Mobile navigation"
              className="fixed inset-y-0 right-0 z-50 flex w-[84%] max-w-sm flex-col justify-between bg-cream p-6 shadow-2xl lg:hidden"
            >
              <div>
                <div className="flex items-center justify-between border-b border-forest/10 pb-5">
                  <BrandLogo variant="dark" showSubtext={false} />
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-forest/15 text-forest transition-colors hover:bg-cream-soft"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-6 flex flex-col gap-1">
                  {NAV_LINKS.map((item, idx) => (
                    <motion.button
                      key={item.sectionId}
                      type="button"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.05 * idx }}
                      onClick={() => handleNavClick(item.sectionId)}
                      className="flex items-center justify-between rounded-xl px-4 py-3.5 text-left font-serif text-2xl font-medium text-forest transition-colors hover:bg-cream-soft hover:text-terracotta-600"
                    >
                      <span>{item.label}</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-terracotta/50" />
                    </motion.button>
                  ))}
                </nav>

                <div className="mt-6 rounded-2xl border border-forest/10 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
                    Display Currency
                  </p>
                  <div className="mt-3">
                    <CurrencySwitcher
                      variant="dark"
                      layoutGroupId="mobile-drawer-currency-pill"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-forest/10 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    openBookingModal();
                  }}
                  className="btn-terracotta w-full py-3.5 text-base"
                >
                  <CalendarCheck className="h-4 w-4" />
                  Book Now
                </button>

                <a
                  href={`tel:${settings.whatsappNumber.replace(/\s+/g, '')}`}
                  className="flex items-center justify-center gap-2 text-xs font-medium text-forest/75 hover:text-forest"
                >
                  <Phone className="h-3.5 w-3.5 text-terracotta" />
                  Concierge: {settings.whatsappNumber}
                </a>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
