import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  DollarSign,
  Facebook,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  updateSiteSettings,
  uploadSingleImage,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useCurrency } from '@/context/CurrencyContext';
import { FALLBACK_SETTINGS, useSettings } from '@/context/SettingsContext';
import { SmartImage } from '@/components/common/SmartImage';

const LIVE_RATE_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

export function AdminSettingsPage() {
  const { settings, isLoading, refreshSettings } = useSettings();
  const { usdToLkrRate: activeLiveRate, isLiveRate } = useCurrency();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [usdToLkrRate, setUsdToLkrRate] = useState(settings.usdToLkrRate);
  const [whatsappReservations, setWhatsappReservations] = useState(
    settings.whatsappReservations || settings.whatsappNumber
  );
  const [whatsappHelp, setWhatsappHelp] = useState(
    settings.whatsappHelp || settings.whatsappNumber
  );
  const [whatsappGulf, setWhatsappGulf] = useState(
    settings.whatsappGulf || settings.whatsappNumber
  );
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [heroTitle, setHeroTitle] = useState(settings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle);
  const [heroImage, setHeroImage] = useState(settings.heroImage);

  const [propertyAddress, setPropertyAddress] = useState(
    settings.propertyAddress || FALLBACK_SETTINGS.propertyAddress || ''
  );
  const [mapCoordinates, setMapCoordinates] = useState(
    settings.mapCoordinates || FALLBACK_SETTINGS.mapCoordinates || ''
  );
  const [mapPinUrl, setMapPinUrl] = useState(
    settings.mapPinUrl || FALLBACK_SETTINGS.mapPinUrl || ''
  );
  const [checkInTime, setCheckInTime] = useState(
    settings.checkInTime || FALLBACK_SETTINGS.checkInTime || '2:00 PM'
  );
  const [checkOutTime, setCheckOutTime] = useState(
    settings.checkOutTime || FALLBACK_SETTINGS.checkOutTime || '11:00 AM'
  );
  const [instagramUrl, setInstagramUrl] = useState(settings.instagramUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(settings.facebookUrl || '');

  const [isSyncingRate, setIsSyncingRate] = useState(false);
  const [isUploadingHero, setIsUploadingHero] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setUsdToLkrRate(
      isLiveRate
        ? Number(activeLiveRate.toFixed(2))
        : settings.usdToLkrRate
    );
    setWhatsappReservations(
      settings.whatsappReservations || settings.whatsappNumber
    );
    setWhatsappHelp(settings.whatsappHelp || settings.whatsappNumber);
    setWhatsappGulf(settings.whatsappGulf || settings.whatsappNumber);
    setContactEmail(settings.contactEmail);
    setHeroTitle(settings.heroTitle);
    setHeroSubtitle(settings.heroSubtitle);
    setHeroImage(settings.heroImage);
    setPropertyAddress(
      settings.propertyAddress || FALLBACK_SETTINGS.propertyAddress || ''
    );
    setMapCoordinates(
      settings.mapCoordinates || FALLBACK_SETTINGS.mapCoordinates || ''
    );
    setMapPinUrl(settings.mapPinUrl || FALLBACK_SETTINGS.mapPinUrl || '');
    setCheckInTime(
      settings.checkInTime || FALLBACK_SETTINGS.checkInTime || '2:00 PM'
    );
    setCheckOutTime(
      settings.checkOutTime || FALLBACK_SETTINGS.checkOutTime || '11:00 AM'
    );
    setInstagramUrl(settings.instagramUrl || '');
    setFacebookUrl(settings.facebookUrl || '');
  }, [settings, activeLiveRate, isLiveRate]);

  const handleSyncLiveRate = async () => {
    setError(null);
    setSuccessMsg(null);
    setIsSyncingRate(true);
    try {
      const response = await fetch(LIVE_RATE_ENDPOINT, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error('Could not reach live exchange rate provider.');
      }
      const data = (await response.json()) as {
        rates?: { LKR?: number };
      };
      const liveLkr = data?.rates?.LKR;
      if (typeof liveLkr !== 'number' || !Number.isFinite(liveLkr) || liveLkr <= 0) {
        throw new Error('Invalid LKR rate returned by provider.');
      }
      const rounded = Number(liveLkr.toFixed(2));
      setUsdToLkrRate(rounded);
      try {
        window.localStorage.setItem(
          'sigiriya_cabana_usd_lkr_rate',
          JSON.stringify({ rate: liveLkr, fetchedAt: Date.now() })
        );
      } catch {
        // Ignore storage errors
      }
      setSuccessMsg(
        `Synced live exchange rate: 1 USD = Rs. ${rounded.toFixed(2)}. Click "Save All Settings" to store as fallback.`
      );
    } catch {
      setUsdToLkrRate(Number(activeLiveRate.toFixed(2)));
      setError(
        'Could not refresh live rate right now. Kept the latest cached rate.'
      );
    } finally {
      setIsSyncingRate(false);
    }
  };

  const handleHeroUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsUploadingHero(true);
    try {
      const uploaded = await uploadSingleImage(file);
      setHeroImage(uploaded.url);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Hero image upload failed. Ensure it is an image under 5MB.'
        )
      );
    } finally {
      setIsUploadingHero(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!Number.isFinite(usdToLkrRate) || usdToLkrRate < 1) {
      setError('USD to LKR exchange rate must be at least 1.');
      return;
    }

    setIsSaving(true);
    try {
      await updateSiteSettings({
        usdToLkrRate: Number(usdToLkrRate),
        whatsappNumber: whatsappReservations.trim(),
        whatsappReservations: whatsappReservations.trim(),
        whatsappHelp: whatsappHelp.trim(),
        whatsappGulf: whatsappGulf.trim(),
        contactEmail: contactEmail.trim(),
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        heroImage: heroImage.trim(),
        propertyAddress: propertyAddress.trim(),
        mapCoordinates: mapCoordinates.trim(),
        mapPinUrl: mapPinUrl.trim(),
        checkInTime: checkInTime.trim(),
        checkOutTime: checkOutTime.trim(),
        instagramUrl: instagramUrl.trim(),
        facebookUrl: facebookUrl.trim(),
      });
      await refreshSettings();
      setSuccessMsg(
        'Settings saved! Exchange rate, location details, check-in/out times, social links, and hero banner are live on the website.'
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to save settings.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <span className="eyebrow-label">Configuration</span>
        <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
          Site, Location &amp; Currency Settings
        </h1>
        <p className="mt-1 text-sm text-charcoal-muted">
          Manage live USD-to-LKR rates, concierge contact, property location &amp;
          Google Maps pin, check-in/out hours, social profiles, and homepage hero
          content.
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Currency & Contact Card */}
          <div className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-forest">
                  Currency &amp; Direct Concierge
                </h2>
                <p className="mt-1 text-xs text-charcoal-muted">
                  Live daily USD → LKR exchange rates update automatically; use
                  Sync Live Rate or set a manual offline fallback below.
                </p>
              </div>
              <button
                type="button"
                disabled={isSyncingRate}
                onClick={() => void handleSyncLiveRate()}
                className="btn-outline py-2 text-xs disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncingRate ? 'animate-spin' : ''}`}
                />
                {isSyncingRate ? 'Syncing Live Rate...' : 'Sync Live Rate'}
              </button>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <DollarSign className="h-3.5 w-3.5 text-terracotta" />
                  USD to LKR Rate *
                </span>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={usdToLkrRate}
                  onChange={(e) => setUsdToLkrRate(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm font-semibold text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-charcoal-muted">
                  Preview: $240 = Rs.{' '}
                  {Math.round(240 * (usdToLkrRate || 0)).toLocaleString()}
                  {isLiveRate ? ' · Live API synced' : ''}
                </span>
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <Mail className="h-3.5 w-3.5 text-terracotta" />
                  Contact Email *
                </span>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="reservations@junglelifesigiriya.com"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-charcoal-muted">
                  Shown on Footer, Contact section, and Booking Receipts
                </span>
              </label>
            </div>

            <div className="mt-5 grid gap-5 border-t border-forest/10 pt-5 sm:grid-cols-3">
              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <MessageCircle className="h-3.5 w-3.5 text-terracotta" />
                  Reservations &amp; Info *
                </span>
                <input
                  type="text"
                  required
                  value={whatsappReservations}
                  onChange={(e) => setWhatsappReservations(e.target.value)}
                  placeholder="+94771234567"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-charcoal-muted">
                  Primary WhatsApp for bookings (include country code)
                </span>
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <MessageCircle className="h-3.5 w-3.5 text-terracotta" />
                  Guest Help &amp; Support *
                </span>
                <input
                  type="text"
                  required
                  value={whatsappHelp}
                  onChange={(e) => setWhatsappHelp(e.target.value)}
                  placeholder="+94771234567"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-charcoal-muted">
                  On-property assistance &amp; guest care line
                </span>
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <MessageCircle className="h-3.5 w-3.5 text-terracotta" />
                  Gulf &amp; Middle East *
                </span>
                <input
                  type="text"
                  required
                  value={whatsappGulf}
                  onChange={(e) => setWhatsappGulf(e.target.value)}
                  placeholder="+94771234567"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-charcoal-muted">
                  Dedicated Gulf &amp; Middle East inquiries line
                </span>
              </label>
            </div>
          </div>

          {/* Location, Map Pin, Check-in/out & Social Links Card */}
          <div className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm sm:p-8">
            <h2 className="font-serif text-2xl font-medium text-forest">
              Location, Stay Hours &amp; Social Profiles
            </h2>
            <p className="mt-1 text-xs text-charcoal-muted">
              Updates the public “Find Us in Sigiriya” map section and Footer
              instantly.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <MapPin className="h-3.5 w-3.5 text-terracotta" />
                  Property Address *
                </span>
                <input
                  type="text"
                  required
                  value={propertyAddress}
                  onChange={(e) => setPropertyAddress(e.target.value)}
                  placeholder="Sigiriya Sanctuary Road, Kimbissa, Sigiriya 21120, Sri Lanka"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <Navigation className="h-3.5 w-3.5 text-terracotta" />
                  Google Maps Coordinates
                </span>
                <input
                  type="text"
                  value={mapCoordinates}
                  onChange={(e) => setMapCoordinates(e.target.value)}
                  placeholder="7.9368356,80.7249723"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 font-mono text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-charcoal-muted">
                  Used for the embedded map (`latitude,longitude`)
                </span>
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <MapPin className="h-3.5 w-3.5 text-terracotta" />
                  Google Maps Pin URL
                </span>
                <input
                  type="url"
                  value={mapPinUrl}
                  onChange={(e) => setMapPinUrl(e.target.value)}
                  placeholder="https://www.google.com/maps/place/..."
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <Clock className="h-3.5 w-3.5 text-terracotta" />
                  Standard Check-in Time *
                </span>
                <input
                  type="text"
                  required
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  placeholder="2:00 PM"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <Clock className="h-3.5 w-3.5 text-terracotta" />
                  Standard Check-out Time *
                </span>
                <input
                  type="text"
                  required
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  placeholder="11:00 AM"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <Instagram className="h-3.5 w-3.5 text-terracotta" />
                  Instagram URL (Optional)
                </span>
                <input
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/junglelifesigiriya"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest/80">
                  <Facebook className="h-3.5 w-3.5 text-terracotta" />
                  Facebook URL (Optional)
                </span>
                <input
                  type="url"
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://facebook.com/junglelifesigiriya"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Homepage Hero Content Card */}
          <div className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-forest">
                  Homepage Hero Banner
                </h2>
                <p className="mt-1 text-xs text-charcoal-muted">
                  Customize the opening headline, subheadline, and scenic
                  background photograph.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-cream px-3 py-1 text-[11px] font-medium text-forest">
                <Sparkles className="h-3 w-3 text-terracotta" />
                Live Preview Below
              </span>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Hero Title *
                </span>
                <input
                  type="text"
                  required
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Hero Subtitle *
                </span>
                <textarea
                  rows={3}
                  required
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                  Hero Background Image *
                </span>
                <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    required
                    value={heroImage}
                    onChange={(e) => setHeroImage(e.target.value)}
                    placeholder="https://... or /uploads/..."
                    className="flex-1 rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => void handleHeroUpload(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingHero}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-outline py-2.5 text-xs disabled:opacity-60"
                  >
                    {isUploadingHero ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {isUploadingHero ? 'Uploading...' : 'Upload Image'}
                  </button>
                </div>
              </div>

              {/* Live Mini Hero Preview */}
              <div className="relative mt-4 h-56 overflow-hidden rounded-2xl border border-forest/15 bg-forest-950 text-cream">
                <SmartImage
                  src={heroImage}
                  alt="Hero preview"
                  className="h-full w-full object-cover opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-forest-950/55 via-forest-950/25 to-forest-950/70" />
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-light">
                    Homepage Preview
                  </span>
                  <h3 className="mt-2 max-w-xl font-serif text-2xl font-medium text-cream sm:text-3xl">
                    {heroTitle || 'Hero Title'}
                  </h3>
                  <p className="mt-2 max-w-lg line-clamp-2 text-xs text-cream/85">
                    {heroSubtitle || 'Hero subtitle preview'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving || isUploadingHero}
              className="btn-terracotta px-8 py-3 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSaving ? 'Saving Settings...' : 'Save All Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
