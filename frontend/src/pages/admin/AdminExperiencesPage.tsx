import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bike,
  Binoculars,
  Car,
  CheckCircle2,
  Clock,
  Coffee,
  Compass,
  Edit3,
  ExternalLink,
  Landmark,
  Leaf,
  Loader2,
  MapPin,
  Mountain,
  Plus,
  RefreshCw,
  Sparkles,
  Sunrise,
  Trash2,
  Trees,
  Upload,
  UtensilsCrossed,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react';
import { fetchAttractions, fetchExperiences } from '@/api/endpoints';
import {
  createAttraction,
  createExperience,
  deleteAttraction,
  deleteExperience,
  updateAttraction,
  updateExperience,
  uploadSingleImage,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useCurrency } from '@/context/CurrencyContext';
import { SmartImage } from '@/components/common/SmartImage';
import type {
  Attraction,
  AttractionIconKey,
  Experience,
  ExperienceIconKey,
} from '@/types';

type ActiveManagerTab = 'attractions' | 'addons';

const EXPERIENCE_ICON_OPTIONS: {
  key: ExperienceIconKey;
  label: string;
  Icon: LucideIcon;
}[] = [
  { key: 'sparkles', label: 'Signature', Icon: Sparkles },
  { key: 'car', label: 'Transfer', Icon: Car },
  { key: 'utensils', label: 'Dining', Icon: UtensilsCrossed },
  { key: 'mountain', label: 'Excursion', Icon: Mountain },
  { key: 'bike', label: 'Cycling', Icon: Bike },
  { key: 'coffee', label: 'Tea & Wellness', Icon: Coffee },
  { key: 'waves', label: 'Pool & Spa', Icon: Waves },
];

const ATTRACTION_ICON_OPTIONS: {
  key: AttractionIconKey;
  label: string;
  Icon: LucideIcon;
}[] = [
  { key: 'mountain', label: 'Fortress / Rock', Icon: Mountain },
  { key: 'sunrise', label: 'Sunrise Summit', Icon: Sunrise },
  { key: 'waves', label: 'Lake / Village', Icon: Waves },
  { key: 'leaf', label: 'Nature / Birds', Icon: Leaf },
  { key: 'trees', label: 'Forest / Ruins', Icon: Trees },
  { key: 'landmark', label: 'Temple / Heritage', Icon: Landmark },
  { key: 'binoculars', label: 'Wildlife Safari', Icon: Binoculars },
  { key: 'compass', label: 'Landmark', Icon: Compass },
];

const getExperienceIcon = (key: ExperienceIconKey): LucideIcon =>
  EXPERIENCE_ICON_OPTIONS.find((item) => item.key === key)?.Icon ?? Sparkles;

const getAttractionIcon = (key: AttractionIconKey): LucideIcon =>
  ATTRACTION_ICON_OPTIONS.find((item) => item.key === key)?.Icon ?? Compass;

interface AddOnFormState {
  name: string;
  description: string;
  priceUSD: string;
  priceLKR: string;
  icon: ExperienceIconKey;
  isBookableAddon: boolean;
  isActive: boolean;
}

const EMPTY_ADDON_FORM: AddOnFormState = {
  name: '',
  description: '',
  priceUSD: '',
  priceLKR: '',
  icon: 'sparkles',
  isBookableAddon: true,
  isActive: true,
};

interface AttractionFormState {
  title: string;
  subtitle: string;
  distance: string;
  travelTime: string;
  bestTime: string;
  description: string;
  mapUrl: string;
  imageUrl: string;
  icon: AttractionIconKey;
  isActive: boolean;
}

const EMPTY_ATTRACTION_FORM: AttractionFormState = {
  title: '',
  subtitle: '',
  distance: '',
  travelTime: '',
  bestTime: '',
  description: '',
  mapUrl: '',
  imageUrl: '',
  icon: 'compass',
  isActive: true,
};

export function AdminExperiencesPage() {
  const { usdToLkrRate, convertUsdToLkr } = useCurrency();
  const attractionFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveManagerTab>('attractions');

  // Shared feedback
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Tab 1: Nearby Attractions state
  const [attractions, setAttractions] = useState<Attraction[]>([]);
  const [isLoadingAttractions, setIsLoadingAttractions] = useState(true);
  const [showAttractionForm, setShowAttractionForm] = useState(false);
  const [editingAttractionId, setEditingAttractionId] = useState<string | null>(
    null
  );
  const [attractionForm, setAttractionForm] = useState<AttractionFormState>(
    EMPTY_ATTRACTION_FORM
  );
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSavingAttraction, setIsSavingAttraction] = useState(false);
  const [busyAttractionId, setBusyAttractionId] = useState<string | null>(null);

  // Tab 2: Booking Modal Add-ons state
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [isLoadingExperiences, setIsLoadingExperiences] = useState(true);
  const [editingAddOnId, setEditingAddOnId] = useState<string | null>(null);
  const [showAddOnForm, setShowAddOnForm] = useState(false);
  const [addOnForm, setAddOnForm] = useState<AddOnFormState>(EMPTY_ADDON_FORM);
  const [isSavingAddOn, setIsSavingAddOn] = useState(false);
  const [busyAddOnId, setBusyAddOnId] = useState<string | null>(null);

  const loadAllData = useCallback(async () => {
    setIsLoadingAttractions(true);
    setIsLoadingExperiences(true);
    setError(null);
    try {
      const [attractionsData, experiencesData] = await Promise.all([
        fetchAttractions(),
        fetchExperiences(),
      ]);
      setAttractions(attractionsData);
      setExperiences(experiencesData);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Failed to load nearby attractions and booking add-ons.'
        )
      );
    } finally {
      setIsLoadingAttractions(false);
      setIsLoadingExperiences(false);
    }
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // ==================== TAB 1: NEARBY ATTRACTIONS HANDLERS ====================
  const openCreateAttraction = () => {
    setEditingAttractionId(null);
    setAttractionForm(EMPTY_ATTRACTION_FORM);
    setShowAttractionForm(true);
    setError(null);
  };

  const openEditAttraction = (item: Attraction) => {
    setEditingAttractionId(item._id);
    setAttractionForm({
      title: item.title,
      subtitle: item.subtitle,
      distance: item.distance,
      travelTime: item.travelTime,
      bestTime: item.bestTime,
      description: item.description,
      mapUrl: item.mapUrl,
      imageUrl: item.imageUrl,
      icon: item.icon,
      isActive: item.isActive,
    });
    setShowAttractionForm(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAttractionImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsUploadingImage(true);
    try {
      const uploaded = await uploadSingleImage(file);
      setAttractionForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Image upload failed. Only JPEG, PNG, WebP, or AVIF images under 5MB are allowed.'
        )
      );
    } finally {
      setIsUploadingImage(false);
      if (attractionFileInputRef.current) {
        attractionFileInputRef.current.value = '';
      }
    }
  };

  const handleSaveAttraction = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!attractionForm.title.trim()) {
      setError('Please enter a landmark title.');
      return;
    }
    if (!attractionForm.description.trim()) {
      setError('Please enter a short description for this attraction.');
      return;
    }

    setIsSavingAttraction(true);
    try {
      const payload = {
        title: attractionForm.title.trim(),
        subtitle:
          attractionForm.subtitle.trim() || 'Cultural Triangle Landmark',
        distance: attractionForm.distance.trim(),
        travelTime: attractionForm.travelTime.trim(),
        bestTime: attractionForm.bestTime.trim(),
        description: attractionForm.description.trim(),
        mapUrl: attractionForm.mapUrl.trim(),
        imageUrl: attractionForm.imageUrl.trim(),
        icon: attractionForm.icon,
        isActive: attractionForm.isActive,
      };

      if (editingAttractionId) {
        const updated = await updateAttraction(editingAttractionId, payload);
        setAttractions((prev) =>
          prev.map((a) => (a._id === updated._id ? updated : a))
        );
        showToast(`Updated attraction "${updated.title}".`);
      } else {
        const created = await createAttraction(payload);
        setAttractions((prev) => [...prev, created]);
        showToast(`Added "${created.title}" to Nearby Attractions.`);
      }

      setShowAttractionForm(false);
      setEditingAttractionId(null);
      setAttractionForm(EMPTY_ATTRACTION_FORM);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to save attraction.'));
    } finally {
      setIsSavingAttraction(false);
    }
  };

  const handleToggleAttractionActive = async (item: Attraction) => {
    setBusyAttractionId(item._id);
    setError(null);
    try {
      const updated = await updateAttraction(item._id, {
        isActive: !item.isActive,
      });
      setAttractions((prev) =>
        prev.map((a) => (a._id === updated._id ? updated : a))
      );
      showToast(
        `"${updated.title}" is now ${
          updated.isActive ? 'published on the public guide' : 'hidden'
        }.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to update attraction.'));
    } finally {
      setBusyAttractionId(null);
    }
  };

  const handleDeleteAttraction = async (item: Attraction) => {
    if (!window.confirm(`Delete "${item.title}" from Nearby Attractions?`)) {
      return;
    }
    setBusyAttractionId(item._id);
    setError(null);
    try {
      await deleteAttraction(item._id);
      setAttractions((prev) => prev.filter((a) => a._id !== item._id));
      showToast(`Deleted "${item.title}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to delete attraction.'));
    } finally {
      setBusyAttractionId(null);
    }
  };

  // ==================== TAB 2: BOOKING MODAL ADD-ONS HANDLERS ====================
  const openCreateAddOn = () => {
    setEditingAddOnId(null);
    setAddOnForm(EMPTY_ADDON_FORM);
    setShowAddOnForm(true);
    setError(null);
  };

  const openEditAddOn = (item: Experience) => {
    setEditingAddOnId(item._id);
    setAddOnForm({
      name: item.name,
      description: item.description,
      priceUSD: String(item.priceUSD),
      priceLKR: String(convertUsdToLkr(item.priceUSD)),
      icon: item.icon,
      isBookableAddon: item.isBookableAddon,
      isActive: item.isActive,
    });
    setShowAddOnForm(true);
    setError(null);
  };

  const handleUsdChange = (nextUsd: string) => {
    setAddOnForm((prev) => {
      if (nextUsd.trim() === '') {
        return { ...prev, priceUSD: '', priceLKR: '' };
      }
      const parsed = Number(nextUsd);
      return {
        ...prev,
        priceUSD: nextUsd,
        priceLKR:
          Number.isFinite(parsed) && parsed >= 0 && usdToLkrRate > 0
            ? String(Math.round(parsed * usdToLkrRate))
            : prev.priceLKR,
      };
    });
  };

  const handleLkrChange = (nextLkr: string) => {
    setAddOnForm((prev) => {
      if (nextLkr.trim() === '') {
        return { ...prev, priceLKR: '', priceUSD: '' };
      }
      const parsed = Number(nextLkr);
      return {
        ...prev,
        priceLKR: nextLkr,
        priceUSD:
          Number.isFinite(parsed) && parsed >= 0 && usdToLkrRate > 0
            ? String(Number((parsed / usdToLkrRate).toFixed(2)))
            : prev.priceUSD,
      };
    });
  };

  const handleSubmitAddOn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedUsd = Number(addOnForm.priceUSD);
    if (!addOnForm.name.trim()) {
      setError('Please enter a name for the booking add-on.');
      return;
    }
    if (
      addOnForm.priceUSD.trim() === '' ||
      !Number.isFinite(parsedUsd) ||
      parsedUsd < 0
    ) {
      setError('Please enter a valid USD price.');
      return;
    }

    const parsedLkr =
      addOnForm.priceLKR.trim() !== '' &&
      Number.isFinite(Number(addOnForm.priceLKR)) &&
      Number(addOnForm.priceLKR) >= 0
        ? Math.round(Number(addOnForm.priceLKR))
        : Math.round(parsedUsd * usdToLkrRate);

    setIsSavingAddOn(true);
    try {
      const payload = {
        name: addOnForm.name.trim(),
        description: addOnForm.description.trim(),
        priceUSD: parsedUsd,
        priceLKR: parsedLkr,
        icon: addOnForm.icon,
        isBookableAddon: addOnForm.isBookableAddon,
        isActive: addOnForm.isActive,
      };

      if (editingAddOnId) {
        const updated = await updateExperience(editingAddOnId, payload);
        setExperiences((prev) =>
          prev.map((item) => (item._id === updated._id ? updated : item))
        );
        showToast(`Updated "${updated.name}".`);
      } else {
        const created = await createExperience(payload);
        setExperiences((prev) => [...prev, created]);
        showToast(`Added "${created.name}" to Booking Add-ons.`);
      }

      setShowAddOnForm(false);
      setEditingAddOnId(null);
      setAddOnForm(EMPTY_ADDON_FORM);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to save add-on.'));
    } finally {
      setIsSavingAddOn(false);
    }
  };

  const handleToggleAddOnField = async (
    item: Experience,
    field: 'isActive' | 'isBookableAddon'
  ) => {
    setBusyAddOnId(item._id);
    setError(null);
    try {
      const updated = await updateExperience(item._id, {
        [field]: !item[field],
      });
      setExperiences((prev) =>
        prev.map((x) => (x._id === updated._id ? updated : x))
      );
      showToast(
        field === 'isActive'
          ? `"${item.name}" is now ${updated.isActive ? 'active' : 'hidden'}.`
          : `"${item.name}" ${
              updated.isBookableAddon
                ? 'will appear in the Booking Modal'
                : 'removed from the Booking Modal'
            }.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to update add-on.'));
    } finally {
      setBusyAddOnId(null);
    }
  };

  const handleDeleteAddOn = async (item: Experience) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) {
      return;
    }
    setBusyAddOnId(item._id);
    setError(null);
    try {
      await deleteExperience(item._id);
      setExperiences((prev) => prev.filter((x) => x._id !== item._id));
      showToast(`Deleted "${item.name}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to delete add-on.'));
    } finally {
      setBusyAddOnId(null);
    }
  };

  const activeAttractionsCount = attractions.filter((a) => a.isActive).length;
  const activeBookableCount = experiences.filter(
    (item) => item.isActive && item.isBookableAddon
  ).length;
  const sampleLkrPlaceholder = String(Math.round(45 * usdToLkrRate));

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="sticky top-[65px] z-20 -mx-5 -mt-5 border-b border-[#E5DFD5]/80 bg-[#FAF8F5]/95 px-5 pb-4 pt-5 backdrop-blur-sm sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-5 sm:pt-6 lg:top-0 lg:-mx-10 lg:-mt-10 lg:px-10 lg:pb-5 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow-label">Destination &amp; Stay CMS</span>
            <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
              Attractions &amp; Booking Add-ons
            </h1>
            <p className="mt-1 text-sm text-charcoal-muted">
              Manage the cultural &amp; wildlife landmarks shown on the public
              website and optional paid add-ons in the Booking Modal.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadAllData()}
              disabled={isLoadingAttractions || isLoadingExperiences}
              className="btn-outline py-2 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isLoadingAttractions || isLoadingExperiences
                    ? 'animate-spin'
                    : ''
                }`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={
                activeTab === 'attractions'
                  ? openCreateAttraction
                  : openCreateAddOn
              }
              className="btn-terracotta py-2.5 text-xs"
            >
              <Plus className="h-4 w-4" />
              {activeTab === 'attractions'
                ? 'Add Nearby Attraction'
                : 'Add Booking Add-on'}
            </button>
          </div>
        </div>
      </div>

      {/* Clear 2-Tab Switcher */}
      <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-forest/12 bg-white p-1.5 shadow-luxury-sm">
        <button
          type="button"
          onClick={() => {
            setActiveTab('attractions');
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
            activeTab === 'attractions'
              ? 'bg-forest text-cream shadow-sm'
              : 'text-forest/75 hover:bg-cream hover:text-forest'
          }`}
        >
          <Compass className="h-4 w-4 text-gold-light" />
          <span>Nearby Attractions (Public Website Guide)</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              activeTab === 'attractions'
                ? 'bg-white/20 text-gold-light'
                : 'bg-cream text-forest/70'
            }`}
          >
            {activeAttractionsCount}/{attractions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('addons');
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
            activeTab === 'addons'
              ? 'bg-forest text-cream shadow-sm'
              : 'text-forest/75 hover:bg-cream hover:text-forest'
          }`}
        >
          <Sparkles className="h-4 w-4 text-gold-light" />
          <span>Booking Modal Add-ons</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              activeTab === 'addons'
                ? 'bg-white/20 text-gold-light'
                : 'bg-cream text-forest/70'
            }`}
          >
            {activeBookableCount}
          </span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {activeTab === 'attractions' ? (
        /* ==================== TAB 1: NEARBY ATTRACTIONS ==================== */
        <div className="space-y-6">
          {/* Create / Edit Attraction Form */}
          {showAttractionForm && (
            <form
              onSubmit={handleSaveAttraction}
              className="rounded-3xl border border-terracotta/30 bg-white p-6 shadow-luxury"
            >
              <div className="flex items-center justify-between border-b border-forest/10 pb-4">
                <h2 className="font-serif text-2xl font-medium text-forest">
                  {editingAttractionId
                    ? 'Edit Nearby Attraction'
                    : 'Add Nearby Attraction'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowAttractionForm(false);
                    setEditingAttractionId(null);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Title *
                  </span>
                  <input
                    type="text"
                    required
                    value={attractionForm.title}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    placeholder="e.g., Sigiriya Lion Rock"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Subtitle / Category
                  </span>
                  <input
                    type="text"
                    value={attractionForm.subtitle}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        subtitle: e.target.value,
                      }))
                    }
                    placeholder="e.g., UNESCO World Heritage Fortress"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Distance
                  </span>
                  <input
                    type="text"
                    value={attractionForm.distance}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        distance: e.target.value,
                      }))
                    }
                    placeholder="e.g., 3.5 km away"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Travel Time
                  </span>
                  <input
                    type="text"
                    value={attractionForm.travelTime}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        travelTime: e.target.value,
                      }))
                    }
                    placeholder="e.g., ~8 min by tuk-tuk"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Best Time to Visit
                  </span>
                  <input
                    type="text"
                    value={attractionForm.bestTime}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        bestTime: e.target.value,
                      }))
                    }
                    placeholder="e.g., Early Morning • 6:30 AM"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Google Maps URL
                  </span>
                  <input
                    type="url"
                    value={attractionForm.mapUrl}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        mapUrl: e.target.value,
                      }))
                    }
                    placeholder="https://www.google.com/maps/search/..."
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Description *
                  </span>
                  <textarea
                    rows={3}
                    required
                    value={attractionForm.description}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Describe the landmark, atmosphere, and highlights for guests..."
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                {/* Photo URL + Local Upload */}
                <div className="sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Cover Photo (Upload or URL)
                  </span>
                  <div className="mt-1 flex flex-col gap-2.5 sm:flex-row">
                    <input
                      type="text"
                      value={attractionForm.imageUrl}
                      onChange={(e) =>
                        setAttractionForm((prev) => ({
                          ...prev,
                          imageUrl: e.target.value,
                        }))
                      }
                      placeholder="https://res.cloudinary.com/..."
                      className="flex-1 rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                    />
                    <input
                      ref={attractionFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={(e) =>
                        void handleAttractionImageUpload(e.target.files?.[0])
                      }
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploadingImage}
                      onClick={() => attractionFileInputRef.current?.click()}
                      className="btn-outline whitespace-nowrap py-2.5 text-xs disabled:opacity-60"
                    >
                      {isUploadingImage ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {isUploadingImage ? 'Uploading...' : 'Upload Photo'}
                    </button>
                  </div>

                  {attractionForm.imageUrl && (
                    <div className="mt-3 h-40 w-full max-w-sm overflow-hidden rounded-2xl border border-forest/15 bg-forest-900">
                      <SmartImage
                        src={attractionForm.imageUrl}
                        alt={attractionForm.title || 'Attraction preview'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                {/* Icon Picker */}
                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Badge Icon
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {ATTRACTION_ICON_OPTIONS.map(({ key, label, Icon }) => {
                      const active = attractionForm.icon === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setAttractionForm((prev) => ({
                              ...prev,
                              icon: key,
                            }))
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-forest bg-forest text-cream'
                              : 'border-forest/15 bg-cream text-forest hover:border-terracotta/50'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-forest sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={attractionForm.isActive}
                    onChange={(e) =>
                      setAttractionForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-forest/30 text-forest accent-forest"
                  />
                  Published in “Sigiriya &amp; Nearby Attractions” on public
                  website
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-forest/10 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAttractionForm(false);
                    setEditingAttractionId(null);
                  }}
                  className="btn-outline py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAttraction || isUploadingImage}
                  className="btn-primary py-2 text-xs disabled:opacity-60"
                >
                  {isSavingAttraction && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {editingAttractionId ? 'Save Changes' : 'Add Attraction'}
                </button>
              </div>
            </form>
          )}

          {/* Attractions Grid */}
          {isLoadingAttractions ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
            </div>
          ) : attractions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-forest/20 bg-white p-12 text-center">
              <Compass className="mx-auto h-9 w-9 text-terracotta/70" />
              <h3 className="mt-3 font-serif text-2xl font-medium text-forest">
                No Nearby Attractions Configured
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-charcoal-muted">
                Add UNESCO heritage fortresses, ancient forest monasteries, or
                safari parks to feature in the public destination guide.
              </p>
              <button
                type="button"
                onClick={openCreateAttraction}
                className="btn-terracotta mt-6 py-2.5 text-xs"
              >
                <Plus className="h-4 w-4" />
                Add Your First Attraction
              </button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {attractions.map((item) => {
                const Icon = getAttractionIcon(item.icon);
                const busy = busyAttractionId === item._id;

                return (
                  <div
                    key={item._id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-luxury-sm transition-all ${
                      item.isActive
                        ? 'border-forest/12'
                        : 'border-stone-200 opacity-75'
                    }`}
                  >
                    <div className="relative h-44 bg-forest-900">
                      <SmartImage
                        src={item.imageUrl || ''}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 via-forest-950/20 to-transparent" />

                      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                        {item.distance && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-forest-950/75 px-2.5 py-0.5 text-[10px] font-medium text-cream backdrop-blur-md">
                            <MapPin className="h-2.5 w-2.5 text-gold-light" />
                            {item.distance}
                          </span>
                        )}
                        {item.travelTime && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-cream/90 px-2.5 py-0.5 text-[10px] font-semibold text-forest backdrop-blur-md">
                            <Clock className="h-2.5 w-2.5 text-terracotta" />
                            {item.travelTime}
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-light">
                            {item.subtitle}
                          </span>
                          <h3 className="truncate font-serif text-xl font-medium text-cream">
                            {item.title}
                          </h3>
                        </div>
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-forest-950/60 text-gold-light">
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="line-clamp-3 text-xs leading-relaxed text-charcoal-muted">
                          {item.description}
                        </p>
                        {item.bestTime && (
                          <p className="mt-2 text-[11px] font-medium text-forest">
                            Best time:{' '}
                            <span className="text-terracotta-700">
                              {item.bestTime}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-forest/10 pt-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleAttractionActive(item)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                            item.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-stone-200 bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {item.isActive ? 'Published' : 'Hidden'}
                        </button>

                        <div className="flex items-center gap-1.5">
                          {item.mapUrl && (
                            <a
                              href={item.mapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${item.title} on Google Maps`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-forest/15 text-forest hover:bg-cream"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditAttraction(item)}
                            aria-label={`Edit ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-forest/15 text-forest hover:bg-cream"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteAttraction(item)}
                            aria-label={`Delete ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ==================== TAB 2: BOOKING MODAL ADD-ONS ==================== */
        <div className="space-y-6">
          {/* Summary Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest/10 bg-white px-5 py-4 shadow-luxury-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream text-terracotta">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-forest">
                  {activeBookableCount === 0
                    ? 'Booking Modal Add-ons Section is Currently Hidden'
                    : `${activeBookableCount} Active Add-${
                        activeBookableCount === 1 ? 'on' : 'ons'
                      } Live in Booking Modal`}
                </p>
                <p className="text-xs text-charcoal-muted">
                  Live exchange rate applied automatically: 1 USD = Rs.{' '}
                  {usdToLkrRate.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Create / Edit Add-on Form */}
          {showAddOnForm && (
            <form
              onSubmit={handleSubmitAddOn}
              className="rounded-3xl border border-terracotta/30 bg-white p-6 shadow-luxury"
            >
              <div className="flex items-center justify-between border-b border-forest/10 pb-4">
                <h2 className="font-serif text-2xl font-medium text-forest">
                  {editingAddOnId
                    ? 'Edit Booking Add-on'
                    : 'New Booking Add-on'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddOnForm(false);
                    setEditingAddOnId(null);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Title *
                  </span>
                  <input
                    type="text"
                    required
                    value={addOnForm.name}
                    onChange={(e) =>
                      setAddOnForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    placeholder="e.g., Curated Candlelight Veranda Dinner"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Short Description
                  </span>
                  <textarea
                    rows={2}
                    value={addOnForm.description}
                    onChange={(e) =>
                      setAddOnForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="e.g., Traditional Sri Lankan chef tasting menu served privately on your cabana deck"
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <div className="sm:col-span-2 rounded-2xl border border-forest/10 bg-cream/60 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-forest/80">
                      Pricing (Two-Way USD ↔ LKR Auto-Sync)
                    </span>
                    <span className="inline-flex items-center rounded-full border border-terracotta/25 bg-white px-2.5 py-0.5 text-[11px] font-medium text-terracotta-700">
                      Live Rate: 1 USD = Rs. {usdToLkrRate.toFixed(2)}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                        Price (USD $) *
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={addOnForm.priceUSD}
                        onChange={(e) => handleUsdChange(e.target.value)}
                        placeholder="45"
                        className="mt-1 w-full rounded-xl border border-forest/15 bg-white px-3.5 py-2.5 text-sm font-semibold text-forest focus:border-terracotta focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                        Price (LKR Rs.) *
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={addOnForm.priceLKR}
                        onChange={(e) => handleLkrChange(e.target.value)}
                        placeholder={sampleLkrPlaceholder}
                        className="mt-1 w-full rounded-xl border border-forest/15 bg-white px-3.5 py-2.5 text-sm font-semibold text-forest focus:border-terracotta focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                {/* Icon Picker */}
                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Icon
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {EXPERIENCE_ICON_OPTIONS.map(({ key, label, Icon }) => {
                      const active = addOnForm.icon === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setAddOnForm((prev) => ({ ...prev, icon: key }))
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-forest bg-forest text-cream'
                              : 'border-forest/15 bg-cream text-forest hover:border-terracotta/50'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Toggles */}
                <div className="flex flex-wrap gap-6 pt-1 sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-forest">
                    <input
                      type="checkbox"
                      checked={addOnForm.isBookableAddon}
                      onChange={(e) =>
                        setAddOnForm((prev) => ({
                          ...prev,
                          isBookableAddon: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-forest/30 text-forest accent-forest"
                    />
                    Show as Optional Add-on in Booking Modal
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-forest">
                    <input
                      type="checkbox"
                      checked={addOnForm.isActive}
                      onChange={(e) =>
                        setAddOnForm((prev) => ({
                          ...prev,
                          isActive: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-forest/30 text-forest accent-forest"
                    />
                    Active / Published
                  </label>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-forest/10 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddOnForm(false);
                    setEditingAddOnId(null);
                  }}
                  className="btn-outline py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAddOn}
                  className="btn-primary py-2 text-xs"
                >
                  {isSavingAddOn && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {editingAddOnId ? 'Save Changes' : 'Create Add-on'}
                </button>
              </div>
            </form>
          )}

          {/* Add-ons List */}
          {isLoadingExperiences ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
            </div>
          ) : experiences.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-forest/20 bg-white p-12 text-center">
              <Sparkles className="mx-auto h-9 w-9 text-terracotta/70" />
              <h3 className="mt-3 font-serif text-2xl font-medium text-forest">
                No Optional Add-ons Created Yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-charcoal-muted">
                Your guest Booking Modal stays minimal and clean without an
                add-ons section until you add optional stay enhancements below.
              </p>
              <button
                type="button"
                onClick={openCreateAddOn}
                className="btn-terracotta mt-6 py-2.5 text-xs"
              >
                <Plus className="h-4 w-4" />
                Create Your First Add-on
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {experiences.map((item) => {
                const Icon = getExperienceIcon(item.icon);
                const busy = busyAddOnId === item._id;

                return (
                  <div
                    key={item._id}
                    className="flex flex-col justify-between rounded-2xl border border-forest/12 bg-white p-5 shadow-luxury-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream text-terracotta-600">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-serif text-xl font-semibold text-forest">
                              {item.name}
                            </h3>
                            <p className="mt-0.5 text-xs font-semibold text-terracotta-700">
                              ${item.priceUSD.toLocaleString()} USD &middot; Rs.{' '}
                              {convertUsdToLkr(item.priceUSD).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditAddOn(item)}
                            disabled={busy}
                            aria-label={`Edit ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-forest/15 text-forest hover:bg-cream"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAddOn(item)}
                            disabled={busy}
                            aria-label={`Delete ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.description && (
                        <p className="mt-3 text-xs leading-relaxed text-charcoal-muted">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-forest/10 pt-4">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleToggleAddOnField(item, 'isActive')
                        }
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                          item.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-stone-200 bg-stone-100 text-stone-600'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Hidden'}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleToggleAddOnField(item, 'isBookableAddon')
                        }
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                          item.isBookableAddon
                            ? 'border-terracotta/30 bg-terracotta-50 text-terracotta-700'
                            : 'border-stone-200 bg-stone-100 text-stone-600'
                        }`}
                      >
                        {item.isBookableAddon
                          ? 'Booking Add-on: ON'
                          : 'Booking Add-on: OFF'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdminExperiencesPage;
