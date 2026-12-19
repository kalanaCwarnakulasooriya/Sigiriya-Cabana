import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  Mail,
  MapPin,
  RefreshCcw,
  ShieldCheck,
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';

export type LegalPolicyType = 'terms' | 'refund' | 'privacy';

interface LegalPolicyPageProps {
  policy: LegalPolicyType;
}

const POLICY_NAV_ITEMS: readonly {
  type: LegalPolicyType;
  label: string;
  to: string;
}[] = [
  { type: 'terms', label: 'Terms & Conditions', to: '/terms' },
  {
    type: 'refund',
    label: 'Cancellation & Refund Policy',
    to: '/refund-policy',
  },
  { type: 'privacy', label: 'Privacy Policy', to: '/privacy-policy' },
];

const LAST_UPDATED = 'December 2026';

export function LegalPolicyPage({ policy }: LegalPolicyPageProps) {
  const { settings } = useSettings();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [policy]);

  const contactEmail =
    settings.contactEmail?.trim() || 'info@junglelifesigiriya.com';
  const propertyAddress =
    settings.propertyAddress?.trim() || 'Sigiriya, Matale District, Sri Lanka';
  const checkInTime = settings.checkInTime?.trim() || '2:00 PM';
  const checkOutTime = settings.checkOutTime?.trim() || '11:00 AM';

  const headerMeta: Record<
    LegalPolicyType,
    {
      eyebrow: string;
      title: string;
      subtitle: string;
      Icon: typeof FileText;
    }
  > = {
    terms: {
      eyebrow: 'Guest Agreement',
      title: 'Terms & Conditions',
      subtitle:
        'Please review the reservation, stay, and payment terms that govern your booking at Jungle Life Sigiriya.',
      Icon: FileText,
    },
    refund: {
      eyebrow: 'Flexible Booking Protection',
      title: 'Cancellation & Refund Policy',
      subtitle:
        'Transparent cancellation windows and refund timelines for direct reservations made with Jungle Life Sigiriya.',
      Icon: RefreshCcw,
    },
    privacy: {
      eyebrow: 'Data Protection & Security',
      title: 'Privacy Policy',
      subtitle:
        'How Jungle Life Sigiriya collects, safeguards, and uses your personal details when booking your sanctuary stay.',
      Icon: ShieldCheck,
    },
  };

  const { eyebrow, title, subtitle, Icon } = headerMeta[policy];

  return (
    <div className="min-h-[75vh] bg-[#FAF8F5] pb-20 pt-28 sm:pb-24 sm:pt-32">
      <div className="container-luxury max-w-4xl">
        {/* Back to Home + Quick Policy Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-forest/15 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-forest shadow-sm transition-colors hover:border-forest hover:bg-forest hover:text-cream"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>

          <nav
            aria-label="Policy documents"
            className="flex flex-wrap items-center gap-1.5"
          >
            {POLICY_NAV_ITEMS.map((item) => {
              const isActive = item.type === policy;
              return (
                <Link
                  key={item.type}
                  to={item.to}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-forest text-cream shadow-sm'
                      : 'border border-forest/15 bg-white text-forest/80 hover:border-forest/40 hover:text-forest'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Page Title Header */}
        <header className="mt-8 border-b border-[#E5DFD5] pb-8">
          <span className="eyebrow-label">
            <Icon className="h-3.5 w-3.5 text-terracotta-600" />
            {eyebrow}
          </span>
          <h1
            className="mt-2.5 text-3xl font-medium tracking-tight text-[#1B362D] sm:text-5xl"
            style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
          >
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal-muted sm:text-base">
            {subtitle}
          </p>
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.16em] text-forest/60">
            Jungle Life Sigiriya &middot; Effective &amp; Updated {LAST_UPDATED}
          </p>
        </header>

        {/* Main Policy Card */}
        <article className="mt-8 rounded-3xl border border-forest/10 bg-white p-6 shadow-luxury-sm sm:p-10 lg:p-12">
          {policy === 'terms' && (
            <div className="space-y-8 text-sm leading-relaxed text-charcoal sm:text-[15px]">
              {/* Key Stay Highlights */}
              <div className="grid gap-3 rounded-2xl border border-forest/10 bg-[#FAF8F5] p-5 sm:grid-cols-3">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-forest/70">
                      Check-in / Check-out
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#1B362D]">
                      {checkInTime} / {checkOutTime}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-forest/70">
                      Online Payments
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#1B362D]">
                      Secured via PayHere
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-forest/70">
                      Pricing Currencies
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#1B362D]">
                      USD ($) &amp; LKR (Rs.)
                    </p>
                  </div>
                </div>
              </div>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  1. Scope &amp; Booking Confirmation
                </h2>
                <p className="text-charcoal-muted">
                  These Terms &amp; Conditions apply to all direct cabana
                  reservations, curated experiences, and hospitality services
                  booked through the official website of{' '}
                  <strong className="text-[#1B362D]">
                    Jungle Life Sigiriya
                  </strong>
                  . By submitting a booking request or completing an online
                  payment, you agree to be bound by these terms on behalf of
                  yourself and all guests in your party.
                </p>
                <p className="text-charcoal-muted">
                  A reservation is officially confirmed only upon successful
                  payment authorization (or written confirmation from our
                  reservations team) and issuance of a booking confirmation
                  reference via email. Guests must provide accurate contact
                  details and be at least 18 years of age to make a reservation.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  2. Check-in &amp; Check-out Policy
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-charcoal-muted">
                  <li>
                    <strong className="text-[#1B362D]">Check-in Time:</strong>{' '}
                    From <strong className="text-[#1B362D]">{checkInTime}</strong>{' '}
                    onwards. Please present a valid passport (for international
                    guests) or Sri Lankan National Identity Card (NIC) at
                    registration.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">Check-out Time:</strong>{' '}
                    By <strong className="text-[#1B362D]">{checkOutTime}</strong>{' '}
                    on your departure date to allow thorough preparation for
                    incoming guests.
                  </li>
                  <li>
                    Early check-in and late check-out requests are warmly
                    accommodated whenever possible, subject to cabana
                    availability and prior arrangement with our concierge.
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  3. Pricing in USD &amp; LKR and Secure PayHere Payments
                </h2>
                <p className="text-charcoal-muted">
                  Nightly cabana rates and optional experience add-ons are
                  displayed transparently in{' '}
                  <strong className="text-[#1B362D]">
                    United States Dollars (USD)
                  </strong>{' '}
                  and{' '}
                  <strong className="text-[#1B362D]">
                    Sri Lankan Rupees (LKR)
                  </strong>
                  , converted using current exchange rates shown on the website.
                  The final payable amount is clearly summarized before you
                  proceed to checkout.
                </p>
                <p className="text-charcoal-muted">
                  All online card and digital payments are processed securely
                  through{' '}
                  <strong className="text-[#1B362D]">PayHere</strong>, a Central
                  Bank of Sri Lanka-approved, PCI-DSS compliant payment gateway.
                  Depending on your card issuer or selected payment currency,
                  your bank may apply its standard foreign transaction or
                  currency conversion fee.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  4. Occupancy Limits &amp; Guest Conduct
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-charcoal-muted">
                  <li>
                    Each cabana has a stated maximum guest capacity. Overnight
                    occupancy may not exceed the number of guests confirmed on
                    your booking without prior approval from management.
                  </li>
                  <li>
                    Jungle Life Sigiriya is a peaceful eco-luxury sanctuary set
                    within a natural forest habitat. Guests are kindly asked to
                    observe quiet hours from 10:00 PM to 7:00 AM, avoid loud
                    music, and respect local wildlife and neighboring guests.
                  </li>
                  <li>
                    Smoking is strictly prohibited inside all timber cabanas and
                    enclosed areas. Designated outdoor areas are available upon
                    request.
                  </li>
                  <li>
                    Illegal substances, hazardous items, or disruptive behavior
                    may result in immediate termination of the stay without
                    refund.
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  5. Property Damage &amp; Liability Responsibility
                </h2>
                <p className="text-charcoal-muted">
                  Our cabanas are handcrafted using reclaimed teak, natural
                  stone, and custom artisanal furnishings. Guests are
                  responsible for keeping their cabana in reasonable condition
                  and will be liable for the actual repair or replacement cost
                  of any intentional, reckless, or negligent damage to property,
                  fixtures, linens, or amenities during their stay.
                </p>
                <p className="text-charcoal-muted">
                  While we take every reasonable measure to ensure a safe and
                  restful environment, Jungle Life Sigiriya is not liable for
                  loss or damage to unattended personal valuables, or for
                  disruptions caused by weather, power grid outages, or events
                  beyond our reasonable control.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  6. Cancellations, Amendments &amp; Governing Law
                </h2>
                <p className="text-charcoal-muted">
                  All booking cancellations, date changes, and refund requests
                  are governed by our{' '}
                  <Link
                    to="/refund-policy"
                    className="font-semibold text-terracotta-700 underline underline-offset-4 hover:text-[#1B362D]"
                  >
                    Cancellation &amp; Refund Policy
                  </Link>
                  . These Terms &amp; Conditions are governed by and construed
                  in accordance with the laws of the Democratic Socialist
                  Republic of Sri Lanka.
                </p>
              </section>
            </div>
          )}

          {policy === 'refund' && (
            <div className="space-y-8 text-sm leading-relaxed text-charcoal sm:text-[15px]">
              {/* Refund Schedule Visual Summary */}
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">
                    7+ Days Before Check-in
                  </p>
                  <p
                    className="mt-1.5 text-3xl font-semibold text-[#1B362D]"
                    style={{
                      fontFamily: 'Georgia, "Cormorant Garamond", serif',
                    }}
                  >
                    100% Refund
                  </p>
                  <p className="mt-1.5 text-xs text-emerald-900/80">
                    Full refund of your reservation amount with zero
                    cancellation penalty.
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-800">
                    3–6 Days Before Check-in
                  </p>
                  <p
                    className="mt-1.5 text-3xl font-semibold text-[#1B362D]"
                    style={{
                      fontFamily: 'Georgia, "Cormorant Garamond", serif',
                    }}
                  >
                    50% Refund
                  </p>
                  <p className="mt-1.5 text-xs text-amber-900/80">
                    Half of the total booking value is refunded; 50% covers held
                    sanctuary dates.
                  </p>
                </div>

                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-800">
                    Within 48 Hours / No-Show
                  </p>
                  <p
                    className="mt-1.5 text-3xl font-semibold text-[#1B362D]"
                    style={{
                      fontFamily: 'Georgia, "Cormorant Garamond", serif',
                    }}
                  >
                    No Refund
                  </p>
                  <p className="mt-1.5 text-xs text-rose-900/80">
                    Cancellations within 48 hours of arrival or non-arrival are
                    non-refundable.
                  </p>
                </div>
              </div>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  1. Standard Cancellation Timeline
                </h2>
                <p className="text-charcoal-muted">
                  Because Jungle Life Sigiriya is an intimate 3-cabana retreat,
                  cancellations directly affect our limited availability. To
                  remain fair and transparent for all guests, the following
                  cancellation terms apply based on the date we receive your
                  written cancellation notice relative to your scheduled
                  check-in date ({checkInTime} Sri Lanka Standard Time, UTC+5:30):
                </p>
                <ul className="list-disc space-y-2 pl-5 text-charcoal-muted">
                  <li>
                    <strong className="text-[#1B362D]">
                      7 or more days prior to check-in:
                    </strong>{' '}
                    Eligible for a{' '}
                    <strong className="text-[#1B362D]">100% full refund</strong>{' '}
                    of the total booking amount paid.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">
                      3 to 6 days prior to check-in:
                    </strong>{' '}
                    Eligible for a{' '}
                    <strong className="text-[#1B362D]">50% refund</strong> of
                    the total booking amount paid.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">
                      Less than 48 hours prior to check-in or No-Show:
                    </strong>{' '}
                    No refund will be issued, and 100% of the reservation total
                    will be charged.
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  2. Refund Processing Window &amp; Method
                </h2>
                <div className="flex items-start gap-3 rounded-2xl border border-forest/10 bg-[#FAF8F5] p-4">
                  <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
                  <p className="text-sm text-charcoal-muted">
                    Approved refunds are initiated promptly through{' '}
                    <strong className="text-[#1B362D]">PayHere</strong> and
                    credited back exclusively to the{' '}
                    <strong className="text-[#1B362D]">
                      original payment method
                    </strong>{' '}
                    used at checkout within{' '}
                    <strong className="text-[#1B362D]">
                      5–10 business days
                    </strong>
                    , depending on your card network and issuing bank&rsquo;s
                    settlement schedule.
                  </p>
                </div>
                <p className="text-charcoal-muted">
                  Please note that refunds cannot be transferred to a different
                  card, third-party bank account, or paid out in cash for online
                  PayHere transactions.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  3. Date Modifications &amp; Early Departures
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-charcoal-muted">
                  <li>
                    <strong className="text-[#1B362D]">
                      Rescheduling Dates:
                    </strong>{' '}
                    Requests to move your stay dates made at least 7 days before
                    check-in are accommodated free of change fees, subject to
                    cabana availability and any applicable seasonal rate
                    difference.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">
                      Early Check-out / Shortened Stays:
                    </strong>{' '}
                    Once checked in, unused nights resulting from an early
                    departure are non-refundable.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">
                      Extraordinary Circumstances:
                    </strong>{' '}
                    In the event of severe weather advisories, travel
                    restrictions, or unforeseen property emergencies preventing
                    your stay, we will work with you to offer a complimentary
                    date reschedule or full refund.
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  4. How to Request a Cancellation or Refund
                </h2>
                <p className="text-charcoal-muted">
                  To cancel or modify your reservation, please email us at{' '}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="font-semibold text-terracotta-700 underline underline-offset-4 hover:text-[#1B362D]"
                  >
                    {contactEmail}
                  </a>{' '}
                  with your{' '}
                  <strong className="text-[#1B362D]">
                    full name, booking reference ID, and check-in date
                  </strong>
                  . Our reservations team will send written confirmation of your
                  cancellation and refund calculation within 24 hours.
                </p>
              </section>
            </div>
          )}

          {policy === 'privacy' && (
            <div className="space-y-8 text-sm leading-relaxed text-charcoal sm:text-[15px]">
              {/* Payment Privacy Assurance Banner */}
              <div className="flex items-start gap-3.5 rounded-2xl border border-forest/15 bg-[#FAF8F5] p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B362D] text-[#FAF8F5]">
                  <Lock className="h-5 w-5 text-gold-light" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-terracotta-700">
                    Zero Card Storage Guarantee
                  </p>
                  <p className="mt-1 text-sm text-charcoal-muted">
                    <strong className="text-[#1B362D]">
                      Jungle Life Sigiriya never collects, sees, or stores your
                      credit or debit card details on our servers.
                    </strong>{' '}
                    All online payment information is encrypted and processed
                    directly by{' '}
                    <strong className="text-[#1B362D]">PayHere</strong>, a
                    PCI-DSS certified payment gateway.
                  </p>
                </div>
              </div>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  1. Information We Collect
                </h2>
                <p className="text-charcoal-muted">
                  When you book a cabana, submit a concierge inquiry, or
                  communicate with Jungle Life Sigiriya, we collect only the
                  personal details necessary to fulfill your stay and support
                  your travel plans:
                </p>
                <ul className="list-disc space-y-2 pl-5 text-charcoal-muted">
                  <li>
                    <strong className="text-[#1B362D]">
                      Guest Identity &amp; Contact Details:
                    </strong>{' '}
                    Full name, email address, and phone or WhatsApp number.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">
                      Reservation Details:
                    </strong>{' '}
                    Check-in and check-out dates, selected cabana, number of
                    guests, optional experience add-ons, and any dietary or
                    arrival notes you choose to share.
                  </li>
                  <li>
                    <strong className="text-[#1B362D]">
                      Payment Confirmation Metadata:
                    </strong>{' '}
                    Transaction reference ID, payment status, and paid amount
                    returned by PayHere (never your card number, expiry date, or
                    CVV).
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  2. How We Use Your Information
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-charcoal-muted">
                  <li>
                    To confirm, manage, and personalize your cabana reservation
                    and requested Sigiriya experiences.
                  </li>
                  <li>
                    To send essential booking confirmations, pre-arrival
                    directions, receipts, and respond to guest support
                    inquiries.
                  </li>
                  <li>
                    To process authorized refunds or reservation modifications
                    in accordance with our Cancellation &amp; Refund Policy.
                  </li>
                  <li>
                    To fulfill statutory guest registration and hospitality
                    record-keeping obligations under Sri Lankan law.
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  3. Payment Processing &amp; Data Security
                </h2>
                <p className="text-charcoal-muted">
                  All online payments on our website are handled exclusively by{' '}
                  <strong className="text-[#1B362D]">PayHere</strong> using
                  industry-standard TLS/SSL encryption and PCI-DSS security
                  controls. Our website is served exclusively over HTTPS, and
                  access to booking records is strictly restricted to authorized
                  Jungle Life Sigiriya hospitality staff via role-based access
                  controls.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  4. Third-Party Sharing &amp; Retention
                </h2>
                <p className="text-charcoal-muted">
                  We <strong className="text-[#1B362D]">never sell, rent, or trade</strong>{' '}
                  your personal information to third-party marketers. Guest data
                  is shared only with trusted service providers essential to
                  operating your reservation (such as PayHere for payment
                  processing and transactional email services for delivering
                  confirmations), or when required by Sri Lankan law.
                </p>
                <p className="text-charcoal-muted">
                  We retain booking records only for as long as needed to
                  complete your stay, handle support or refund inquiries, and
                  comply with legal and accounting requirements.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2
                  className="text-xl font-semibold text-[#1B362D] sm:text-2xl"
                  style={{ fontFamily: 'Georgia, "Cormorant Garamond", serif' }}
                >
                  5. Your Privacy Rights &amp; Contact Us
                </h2>
                <p className="text-charcoal-muted">
                  You may request access to, correction of, or deletion of your
                  personal contact details at any time by writing to our privacy
                  and reservations team at{' '}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="font-semibold text-terracotta-700 underline underline-offset-4 hover:text-[#1B362D]"
                  >
                    {contactEmail}
                  </a>
                  . We will respond promptly to all verified requests.
                </p>
              </section>
            </div>
          )}

          {/* Shared Contact Footer inside Policy Card */}
          <div className="mt-10 flex flex-col gap-4 border-t border-[#E5DFD5] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs text-charcoal-muted">
              <p className="font-semibold uppercase tracking-[0.14em] text-[#1B362D]">
                Questions about this policy?
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <a
                  href={`mailto:${contactEmail}`}
                  className="inline-flex items-center gap-1.5 font-medium text-terracotta-700 hover:text-[#1B362D]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {contactEmail}
                </a>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-forest/60" />
                  {propertyAddress}
                </span>
              </div>
            </div>

            <Link
              to="/"
              className="btn-primary shrink-0 px-5 py-2.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}

export default LegalPolicyPage;
