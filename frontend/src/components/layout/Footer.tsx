import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Clock,
  Facebook,
  Instagram,
  Leaf,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useCurrency } from '@/context/CurrencyContext';
import { useSettings } from '@/context/SettingsContext';

const QUICK_LINKS = [
  { label: 'Home', sectionId: 'home' },
  { label: 'Our Cabanas', sectionId: 'cabanas' },
  { label: 'Experiences', sectionId: 'experiences' },
  { label: 'Gallery', sectionId: 'gallery' },
  { label: 'Contact & Location', sectionId: 'contact' },
];

const PROPERTY_GOOGLE_MAPS_URL =
  "https://www.google.com/maps/place/7%C2%B056'12.6%22N+80%C2%B043'29.9%22E/@7.9368356,80.7223974,17z";

export function Footer() {
  const { settings } = useSettings();
  const { usdToLkrRate } = useCurrency();
  const location = useLocation();
  const navigate = useNavigate();

  const whatsappDigits = settings.whatsappNumber.replace(/[^\d]/g, '');
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        'Hello Sigiriya Cabana Concierge, I would like to inquire about staying at your cabanas.'
      )}`
    : '';

  const instagramUrl = settings.instagramUrl?.trim() || '';
  const facebookUrl = settings.facebookUrl?.trim() || '';
  const propertyAddress =
    settings.propertyAddress?.trim() ||
    'Sigiriya Sanctuary Road, Kimbissa, Sigiriya 21120, Sri Lanka';
  const mapPinUrl = settings.mapPinUrl?.trim() || PROPERTY_GOOGLE_MAPS_URL;
  const checkInTime = settings.checkInTime?.trim() || '2:00 PM';
  const checkOutTime = settings.checkOutTime?.trim() || '11:00 AM';

  const socialLinks = [
    ...(instagramUrl
      ? [
          {
            label: 'Instagram',
            href: instagramUrl,
            Icon: Instagram,
          },
        ]
      : []),
    ...(facebookUrl
      ? [
          {
            label: 'Facebook',
            href: facebookUrl,
            Icon: Facebook,
          },
        ]
      : []),
    ...(whatsappUrl
      ? [
          {
            label: 'WhatsApp',
            href: whatsappUrl,
            Icon: MessageCircle,
          },
        ]
      : []),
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
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-terracotta/10 blur-3xl"
      />

      <div className="container-luxury relative pt-16 pb-10 lg:pt-20 lg:pb-12">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand Narrative */}
          <div className="lg:col-span-4">
            <BrandLogo variant="light" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-cream/75">
              An intimate 3-cabana eco-luxury retreat nestled within the tranquil
              forests of Sigiriya, Sri Lanka. Thoughtfully built with reclaimed
              teak, solar power, and deep respect for the ancient Cultural
              Triangle wilderness.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3.5 py-1.5 text-xs text-gold-light">
              <Leaf className="h-3.5 w-3.5" />
              100% Solar-Assisted & Zero Single-Use Plastic
            </div>

            {socialLinks.length > 0 && (
              <div className="mt-5 flex items-center gap-2.5">
                {socialLinks.map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Sigiriya Cabana on ${label}`}
                    title={label}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-cream/75 transition-colors hover:border-[#C88A55]/60 hover:bg-[#C88A55]/15 hover:text-[#C88A55]"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="font-serif text-lg font-medium text-gold-light">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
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

          {/* Column 3: Sanctuary Details */}
          <div className="lg:col-span-3">
            <h3 className="font-serif text-lg font-medium text-gold-light">
              Stay Essentials
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-cream/75">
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
                  Complimentary morning Ceylon bed tea &bull; Free private
                  parking
                </span>
              </li>
            </ul>
          </div>

          {/* Column 4: Direct Contact */}
          <div className="lg:col-span-3">
            <h3 className="font-serif text-lg font-medium text-gold-light">
              Direct Concierge
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-cream/80">
              {whatsappUrl && (
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 transition-colors hover:text-gold-light"
                  >
                    <MessageCircle className="h-4 w-4 text-terracotta-300" />
                    <span>{settings.whatsappNumber} (WhatsApp)</span>
                  </a>
                </li>
              )}
              <li>
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="inline-flex items-center gap-2.5 transition-colors hover:text-gold-light"
                >
                  <Mail className="h-4 w-4 text-terracotta-300" />
                  <span>{settings.contactEmail}</span>
                </a>
              </li>
            </ul>

            <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-cream/70">
              <p className="font-medium text-cream/90">Direct Booking Promise</p>
              <p className="mt-1 leading-relaxed">
                Best nightly rates in USD or LKR with complimentary morning
                Ceylon bed tea included.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Legal, Credit & Meta Bar */}
        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-7 pb-20 text-center text-xs text-cream/60 sm:pb-10 lg:flex-row lg:text-left">
          <p className="shrink-0">
            &copy; {new Date().getFullYear()} Sigiriya Cabana. All rights
            reserved.
          </p>

          <p className="text-stone-400 transition-colors hover:text-[#C88A55]">
            Designed &amp; Developed by Kalana Warnakulasooriya
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-end">
            <span className="whitespace-nowrap">
              Live Rate: 1 USD = Rs. {usdToLkrRate.toFixed(2)}
            </span>
            <Link
              to="/admin/login"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-cream/60 transition-colors hover:text-gold-light"
            >
              <Lock className="h-3 w-3" />
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
