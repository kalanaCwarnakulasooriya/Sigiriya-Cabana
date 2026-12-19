import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Send,
} from 'lucide-react';
import { extractApiErrorMessage } from '@/api/client';
import { submitGuestInquiry } from '@/api/endpoints';
import { useSettings } from '@/context/SettingsContext';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import { buildWhatsAppUrl } from '@/utils/resortHelpers';

const PRIMARY_WHATSAPP_DISPLAY = '+94 71 952 4213';
const OTHER_TOPIC_VALUE = 'Other';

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
  {
    value: OTHER_TOPIC_VALUE,
    label: 'Other',
  },
];

export function ContactSection() {
  const { settings } = useSettings();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Cabana Availability & Rates');
  const [customTopic, setCustomTopic] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isOtherTopic = topic === OTHER_TOPIC_VALUE;

  const mapCoordinates = settings.mapCoordinates?.trim() || '';
  const mapEmbedUrl = mapCoordinates
    ? `https://maps.google.com/maps?q=${encodeURIComponent(
        mapCoordinates
      )}&z=16&output=embed`
    : '';
  const mapDirectionsUrl = settings.mapPinUrl?.trim() || '';
  const propertyAddress = settings.propertyAddress?.trim() || '';

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const resolvedTopic = isOtherTopic ? customTopic.trim() : topic;
    if (isOtherTopic && resolvedTopic.length < 2) {
      setSubmitError('Please specify your inquiry topic.');
      return;
    }

    setSubmitError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const result = await submitGuestInquiry({
        name: name.trim(),
        email: email.trim(),
        topic: resolvedTopic,
        message: message.trim(),
      });

      setSuccessMessage(result.message);
      setName('');
      setEmail('');
      setCustomTopic('');
      setMessage('');
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(
          error,
          'We could not send your inquiry right now. Please try again shortly.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const directWhatsAppUrl = buildWhatsAppUrl(
    PRIMARY_WHATSAPP_DISPLAY,
    'Ayubowan! I have a question regarding Jungle Life in Sigiriya.'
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
            {/* Google Map Centered on Jungle Life Sigiriya Exact Coordinates */}
            <div className="overflow-hidden rounded-3xl border border-forest/12 bg-white p-2 shadow-luxury-sm">
              <div className="relative h-80 overflow-hidden rounded-2xl bg-cream-deep sm:h-96">
                {mapEmbedUrl ? (
                  <iframe
                    title={`Jungle Life Sigiriya Location Map — ${mapCoordinates}`}
                    src={mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-charcoal-muted">
                    Loading property location map...
                  </div>
                )}
              </div>
              {(mapCoordinates || mapDirectionsUrl) && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-charcoal-muted">
                  {mapCoordinates && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-forest">
                      <Navigation className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                      <span>{mapCoordinates} &bull; Sigiriya, Sri Lanka</span>
                    </span>
                  )}
                  {mapDirectionsUrl && (
                    <a
                      href={mapDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-semibold text-terracotta-700 hover:text-forest"
                    >
                      Open in Google Maps
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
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
                  {PRIMARY_WHATSAPP_DISPLAY}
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

            <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Your Name
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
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
                  maxLength={200}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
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
                onChange={(nextTopic) => {
                  setTopic(nextTopic);
                  if (nextTopic !== OTHER_TOPIC_VALUE) {
                    setCustomTopic('');
                  }
                  if (submitError) setSubmitError(null);
                }}
              />

              <AnimatePresence initial={false}>
                {isOtherTopic && (
                  <motion.div
                    key="custom-topic-field"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="overflow-hidden"
                  >
                    <label className="block pt-0.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                        Specify Your Topic
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={160}
                        value={customTopic}
                        onChange={(e) => {
                          setCustomTopic(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        placeholder="Please specify your inquiry topic"
                        className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                      />
                    </label>
                  </motion.div>
                )}
              </AnimatePresence>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Message
                </span>
                <textarea
                  rows={4}
                  required
                  minLength={5}
                  maxLength={3000}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="Share your preferred travel dates, group size, or any special requests..."
                  className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary w-full bg-[#1B362D] py-3 text-white hover:bg-[#142922] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending Inquiry...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Send Email Inquiry
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
