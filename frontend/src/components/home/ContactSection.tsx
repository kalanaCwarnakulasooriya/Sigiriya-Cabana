import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Send,
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import { buildWhatsAppUrl } from '@/utils/resortHelpers';

const DEFAULT_MAP_COORDINATES = '7.9368356,80.7249723';
const DEFAULT_MAP_DIRECTIONS_URL =
  "https://www.google.com/maps/place/7%C2%B056'12.6%22N+80%C2%B043'29.9%22E/@7.9368356,80.7223974,17z";
const DEFAULT_PROPERTY_ADDRESS =
  'Sigiriya Sanctuary Road, Kimbissa, Sigiriya 21120, Sri Lanka';

const INQUIRY_TOPIC_OPTIONS: readonly LuxurySelectOption<string>[] = [
  {
    value: 'Cabana Availability & Rates',
    label: 'Cabana Availability & Rates',
  },
  {
    value: 'Coming Soon Waitlist (Cabanas 2 & 3)',
    label: 'Coming Soon Waitlist (Cabanas 2 & 3)',
  },
  {
    value: 'Custom Sigiriya Itinerary & Landmarks',
    label: 'Custom Sigiriya Itinerary & Landmarks',
  },
  {
    value: 'Honeymoon / Celebration Setup',
    label: 'Honeymoon / Celebration Setup',
  },
  {
    value: 'Extended Forest Retreat Stay',
    label: 'Extended Forest Retreat Stay',
  },
];

export function ContactSection() {
  const { settings } = useSettings();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Cabana Availability & Rates');
  const [message, setMessage] = useState('');
  const [sentMode, setSentMode] = useState<'whatsapp' | 'email' | null>(null);

  const mapCoordinates =
    settings.mapCoordinates?.trim() || DEFAULT_MAP_COORDINATES;
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    mapCoordinates
  )}&z=16&output=embed`;
  const mapDirectionsUrl =
    settings.mapPinUrl?.trim() || DEFAULT_MAP_DIRECTIONS_URL;
  const propertyAddress =
    settings.propertyAddress?.trim() || DEFAULT_PROPERTY_ADDRESS;

  const composeInquiryText = () => {
    return [
      `Ayubowan Sigiriya Cabana Concierge,`,
      ``,
      `Name: ${name || 'Guest'}`,
      `Email: ${email || 'Not provided'}`,
      `Topic: ${topic}`,
      `Message: ${message || 'I would love more information about staying at your cabanas.'}`,
    ].join('\n');
  };

  const handleWhatsAppSubmit = (e: FormEvent) => {
    e.preventDefault();
    const url = buildWhatsAppUrl(
      settings.whatsappNumber,
      composeInquiryText()
    );
    window.open(url, '_blank', 'noopener,noreferrer');
    setSentMode('whatsapp');
  };

  const handleEmailClick = () => {
    const subject = encodeURIComponent(
      `[Sigiriya Cabana Inquiry] ${topic} — ${name || 'Guest'}`
    );
    const body = encodeURIComponent(composeInquiryText());
    window.location.href = `mailto:${settings.contactEmail}?subject=${subject}&body=${body}`;
    setSentMode('email');
  };

  const directWhatsAppUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Ayubowan! I have a question regarding Sigiriya Cabana.'
  );

  return (
    <section
      id="contact"
      className="scroll-mt-20 border-t border-forest/10 bg-cream-soft py-20 lg:py-28"
    >
      <div className="container-luxury">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="eyebrow-label">
            <MapPin className="h-3.5 w-3.5" />
            Location & Concierge
          </span>
          <h2 className="mt-3 font-serif text-4xl font-medium text-forest sm:text-5xl">
            Find Us in Sigiriya
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-charcoal-muted sm:text-base">
            Tucked along a quiet forest lane minutes from Sigiriya Lion Rock.
            Reach out directly for custom Sigiriya itineraries, honeymoon stays,
            or extended forest retreats.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-8 lg:grid-cols-12">
          {/* Left: Embedded Google Map + Property Info */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.6 }}
            className="flex flex-col gap-6 lg:col-span-7"
          >
            {/* Google Map Centered on Sigiriya Cabana Exact Coordinates */}
            <div className="overflow-hidden rounded-3xl border border-forest/12 bg-white p-2 shadow-luxury-sm">
              <div className="relative h-80 overflow-hidden rounded-2xl bg-cream-deep sm:h-96">
                <iframe
                  title={`Sigiriya Cabana Location Map — ${mapCoordinates}`}
                  src={mapEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full w-full border-0"
                  allowFullScreen
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-charcoal-muted">
                <span className="inline-flex items-center gap-1.5 font-medium text-forest">
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                  <span>{mapCoordinates} &bull; Sigiriya, Sri Lanka</span>
                </span>
                <a
                  href={mapDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-terracotta-700 hover:text-forest"
                >
                  Open in Google Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Direct Contact Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <a
                href={mapDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-forest/10 bg-white p-5 shadow-luxury-sm transition-colors hover:border-terracotta/40"
              >
                <MapPin className="h-5 w-5 text-terracotta" />
                <h3 className="mt-3 font-serif text-lg font-medium text-forest group-hover:text-terracotta-700">
                  Address
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">
                  {propertyAddress}
                </p>
              </a>

              <a
                href={directWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-forest/10 bg-white p-5 shadow-luxury-sm transition-colors hover:border-terracotta/40"
              >
                <Phone className="h-5 w-5 text-terracotta" />
                <h3 className="mt-3 font-serif text-lg font-medium text-forest group-hover:text-terracotta-700">
                  Phone / WhatsApp
                </h3>
                <p className="mt-1 text-xs font-medium text-charcoal-muted">
                  {settings.whatsappNumber}
                </p>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta-600">
                  <Clock className="h-3 w-3" />
                  Daily 7 AM – 10 PM (IST)
                </span>
              </a>

              <a
                href={`mailto:${settings.contactEmail}`}
                className="group rounded-2xl border border-forest/10 bg-white p-5 shadow-luxury-sm transition-colors hover:border-terracotta/40"
              >
                <Mail className="h-5 w-5 text-terracotta" />
                <h3 className="mt-3 font-serif text-lg font-medium text-forest group-hover:text-terracotta-700">
                  Email
                </h3>
                <p className="mt-1 break-all text-xs font-medium text-charcoal-muted">
                  {settings.contactEmail}
                </p>
                <span className="mt-2 inline-block text-[11px] font-semibold text-terracotta-600">
                  Replies within 2 hours
                </span>
              </a>
            </div>
          </motion.div>

          {/* Right: Direct Concierge Inquiry Form */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury sm:p-8 lg:col-span-5"
          >
            <span className="eyebrow-label">Quick Direct Inquiry</span>
            <h3 className="mt-2 font-serif text-3xl font-medium text-forest">
              Speak With Our Host
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-charcoal-muted sm:text-sm">
              Planning custom Sigiriya itineraries, honeymoon stays, or extended
              forest retreats? Send us a note and we’ll craft your stay.
            </p>

            <form onSubmit={handleWhatsAppSubmit} className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Your Name
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Email Address
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <LuxurySelect
                id="contact-inquiry-topic"
                label="Inquiry Topic"
                variant="field"
                value={topic}
                options={INQUIRY_TOPIC_OPTIONS}
                onChange={setTopic}
              />

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Message
                </span>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your preferred travel dates, group size, or any special requests..."
                  className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              {sentMode && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {sentMode === 'whatsapp'
                      ? 'WhatsApp concierge chat opened with your inquiry!'
                      : 'Email draft opened in your mail client!'}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-2.5 pt-2">
                <button type="submit" className="btn-primary w-full py-3">
                  <MessageCircle className="h-4 w-4 text-gold-light" />
                  Send Instant WhatsApp Inquiry
                </button>
                <button
                  type="button"
                  onClick={handleEmailClick}
                  className="btn-outline w-full py-2.5 text-xs sm:text-sm"
                >
                  <Send className="h-3.5 w-3.5" />
                  Or Send via Email
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
