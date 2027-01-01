import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Clock,
  Facebook,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useCurrency } from '@/context/CurrencyContext';
import { useSettings } from '@/context/SettingsContext';
import { buildWhatsAppUrl } from '@/utils/resortHelpers';

const QUICK_LINKS = [
  { label: 'Home', sectionId: 'home' },
  { label: 'Our Cabanas', sectionId: 'cabanas' },
  { label: 'Experiences', sectionId: 'experiences' },
  { label: 'Gallery', sectionId: 'gallery' },
  { label: 'Contact & Location', sectionId: 'contact' },
];

const CONCIERGE_CONTACTS = {
  reservationsPhone: '+94 71 952 4213',
  supportPhone: '+94 71 952 4213',
  gulfPhone: '+965 504 29972',
  supportEmail: 'support@junglelifesigiriya.com',
} as const;

// Update facebookUrl / youtubeUrl here with your official social page URLs
const SOCIAL_LINKS_CONFIG = {
  whatsappUrl: 'https://wa.me/94719524213',
  facebookUrl: '#',
  youtubeUrl: '#',
} as const;

const APP_VERSION = 'v1.0.0';

export function Footer() {
  const { settings } = useSettings();
  const { usdToLkrRate } = useCurrency();
  const location = useLocation();
  const navigate = useNavigate();

  const rawViteEnablePayHere = import.meta.env.VITE_ENABLE_PAYHERE;
  const isPayHereEnabled =
    rawViteEnablePayHere !== undefined
      ? rawViteEnablePayHere === 'true'
      : Boolean(settings.enablePayHere);

  const conciergeLines = [
    {
      id: 'reservations',
      label: 'Reservations & Info',
      number: CONCIERGE_CONTACTS.reservationsPhone,
      href: buildWhatsAppUrl(
        CONCIERGE_CONTACTS.reservationsPhone,
        'Ayubowan Jungle Life! I would like to inquire about cabana reservations and availability in Sigiriya.'
      ),
    },
    {
      id: 'help',
      label: 'Guest Help & Support',
      number: CONCIERGE_CONTACTS.supportPhone,
      href: buildWhatsAppUrl(
        CONCIERGE_CONTACTS.supportPhone,
        'Hello Jungle Life Guest Support! I need assistance with my stay or booking in Sigiriya.'
      ),
    },
    {
      id: 'gulf',
      label: 'Gulf & Middle East Inquiries',
      number: CONCIERGE_CONTACTS.gulfPhone,
      href: buildWhatsAppUrl(
        CONCIERGE_CONTACTS.gulfPhone,
        'Marhaba & Ayubowan Jungle Life! I am inquiring from the Gulf / Middle East regarding a stay at Jungle Life in Sigiriya.'
      ),
    },
  ];

  const facebookUrl =
    settings.facebookUrl?.trim() || SOCIAL_LINKS_CONFIG.facebookUrl;
  const propertyAddress = settings.propertyAddress?.trim() || '';
  const mapPinUrl = settings.mapPinUrl?.trim() || '';
  const checkInTime = settings.checkInTime?.trim() || '';
  const checkOutTime = settings.checkOutTime?.trim() || '';

  const socialLinks = [
    {
      label: 'WhatsApp',
      href: SOCIAL_LINKS_CONFIG.whatsappUrl,
      Icon: MessageCircle,
      isExternal: true,
    },
    {
      label: 'Facebook',
      href: facebookUrl,
      Icon: Facebook,
      isExternal: facebookUrl !== '#',
    },
    {
      label: 'YouTube',
      href: SOCIAL_LINKS_CONFIG.youtubeUrl,
      Icon: Youtube,
      isExternal: SOCIAL_LINKS_CONFIG.youtubeUrl !== '#',
    },
  ];

  const handleSectionLink = (sectionId: string) => {
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  return (
    <footer className="relative overflow-hidden border-t border-gold/25 bg-forest text-cream">
      {/* Subtle decorative glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-terracotta/10 blur-3xl"
      />

      <div className="container-luxury relative pt-10 pb-6 lg:pt-12 lg:pb-7">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand Narrative */}
          <div className="lg:col-span-4">
            <BrandLogo variant="light" />
            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-cream/75">
              An intimate 3-cabana eco-luxury retreat nestled within the tranquil
              forests of Sigiriya, Sri Lanka. Thoughtfully crafted with reclaimed
              teak, natural stone, and deep respect for the ancient Cultural
              Triangle wilderness.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-[11px] font-medium text-gold-light">
              <Leaf className="h-3.5 w-3.5 shrink-0" />
              Eco-Conscious Timber &amp; Zero Single-Use Plastic
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              {socialLinks.map(({ label, href, Icon, isExternal }) => (
                <a
                  key={label}
                  href={href}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  onClick={
                    !isExternal ? (e) => e.preventDefault() : undefined
                  }
                  aria-label={`Jungle Life on ${label}`}
                  title={label}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-cream/75 transition-colors hover:border-[#C88A55]/60 hover:bg-[#C88A55]/15 hover:text-[#C88A55]"
                >
                  <Icon className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="font-serif text-lg font-medium text-gold-light">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {QUICK_LINKS.map((item) => (
                <li key={item.sectionId}>
                  <button
                    type="button"
                    onClick={() => handleSectionLink(item.sectionId)}
                    className="text-cream/75 transition-colors hover:text-gold-light"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Stay Essentials */}
          <div className="lg:col-span-3">
            <h3 className="font-serif text-lg font-medium text-gold-light">
              Stay Essentials
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-cream/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-300" />
                <a
                  href={mapPinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-4 transition-colors hover:text-gold-light hover:underline"
                >
                  {propertyAddress}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-300" />
                <span>
                  Check-in: {checkInTime} &middot; Check-out: {checkOutTime}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-300" />
                <span>
                  Direct USD/LKR rates. Complimentary morning Ceylon bed tea
                  &amp; free parking
                </span>
              </li>
            </ul>
          </div>

          {/* Column 4: Direct Concierge (3 Dedicated WhatsApp Numbers + Email) */}
          <div className="lg:col-span-3">
            <h3 className="font-serif text-lg font-medium text-gold-light">
              Direct Concierge
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-cream/85">
              {conciergeLines.map((line) => (
                <li key={line.id}>
                  <a
                    href={line.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-2.5 transition-colors hover:text-gold-light"
                  >
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-300 transition-colors group-hover:text-gold-light" />
                    <span className="leading-snug">
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-light/85">
                        {line.label}
                      </span>
                      <span className="text-xs font-medium text-cream/90 group-hover:text-white">
                        {line.number}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
              <li className="pt-0.5">
                <a
                  href={`mailto:${CONCIERGE_CONTACTS.supportEmail}`}
                  className="inline-flex items-center gap-2.5 text-xs text-cream/80 transition-colors hover:text-gold-light"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-terracotta-300" />
                  <span className="break-all">
                    {CONCIERGE_CONTACTS.supportEmail}
                  </span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Legal & PayHere Compliance Policy Links */}
        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs lg:flex-row">
          <nav
            aria-label="Legal policies"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-medium text-cream/85 lg:justify-start"
          >
            <Link
              to="/terms"
              className="underline-offset-4 transition-colors hover:text-gold-light hover:underline"
            >
              Terms &amp; Conditions
            </Link>
            <span aria-hidden="true" className="text-gold/40">
              &bull;
            </span>
            <Link
              to="/refund-policy"
              className="underline-offset-4 transition-colors hover:text-gold-light hover:underline"
            >
              Cancellation &amp; Refund Policy
            </Link>
            <span aria-hidden="true" className="text-gold/40">
              &bull;
            </span>
            <Link
              to="/privacy-policy"
              className="underline-offset-4 transition-colors hover:text-gold-light hover:underline"
            >
              Privacy Policy
            </Link>
          </nav>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gold-light/85">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-terracotta-300" />
            {isPayHereEnabled
              ? 'Online Payments Secured via PayHere'
              : 'Direct Reservations · Pay at Property or Bank Transfer'}
          </span>
        </div>

        {/* Sleek Compact Bottom Bar */}
        <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-4 text-center text-xs text-cream/60 lg:flex-row lg:text-left">
          <p className="shrink-0">
            &copy; {new Date().getFullYear()} Jungle Life. All rights reserved.{' '}
            <span className="text-cream/45">&middot; {APP_VERSION}</span>
          </p>

          <p className="text-stone-400 transition-colors hover:text-[#C88A55]">
            Designed &amp; Developed by Kalana Warnakulasooriya
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 lg:justify-end">
            <span className="whitespace-nowrap">
              Live Rate: 1 USD = Rs. {usdToLkrRate.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
