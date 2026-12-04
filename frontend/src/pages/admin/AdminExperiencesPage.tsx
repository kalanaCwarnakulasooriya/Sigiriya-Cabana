import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bike,
  Car,
  CheckCircle2,
  Coffee,
  Edit3,
  Loader2,
  Mountain,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react';
import { fetchExperiences } from '@/api/endpoints';
import {
  createExperience,
  deleteExperience,
  updateExperience,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useCurrency } from '@/context/CurrencyContext';
import type { Experience, ExperienceIconKey } from '@/types';

const ICON_OPTIONS: {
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

const getIconComponent = (key: ExperienceIconKey): LucideIcon => {
  return ICON_OPTIONS.find((item) => item.key === key)?.Icon ?? Sparkles;
};

interface FormState {
  name: string;
  description: string;
  priceUSD: string;
  priceLKR: string;
  icon: ExperienceIconKey;
  isBookableAddon: boolean;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  description: '',
  priceUSD: '',
  priceLKR: '',
  icon: 'sparkles',
  isBookableAddon: true,
  isActive: true,
};

export function AdminExperiencesPage() {
  const { usdToLkrRate } = useCurrency();
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadExperiences = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchExperiences();
      setExperiences(data);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Failed to load experiences and add-ons.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExperiences();
  }, [loadExperiences]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setError(null);
  };

  const openEditForm = (item: Experience) => {
    setEditingId(item._id);
    setForm({
      name: item.name,
      description: item.description,
      priceUSD: String(item.priceUSD),
      priceLKR: String(item.priceLKR),
      icon: item.icon,
      isBookableAddon: item.isBookableAddon,
      isActive: item.isActive,
    });
    setShowForm(true);
    setError(null);
  };

  const handleUsdChange = (nextUsd: string) => {
    const parsed = Number(nextUsd);
    setForm((prev) => ({
      ...prev,
      priceUSD: nextUsd,
      priceLKR:
        nextUsd.trim() !== '' && Number.isFinite(parsed) && parsed >= 0
          ? String(Math.round(parsed * usdToLkrRate))
          : '',
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedUsd = Number(form.priceUSD);
    if (!form.name.trim()) {
      setError('Please enter a name for the experience or add-on.');
      return;
    }
    if (!Number.isFinite(parsedUsd) || parsedUsd < 0) {
      setError('Please enter a valid USD price.');
      return;
    }

    const parsedLkr =
      form.priceLKR.trim() !== '' && Number.isFinite(Number(form.priceLKR))
        ? Number(form.priceLKR)
        : Math.round(parsedUsd * usdToLkrRate);

    setIsSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        priceUSD: parsedUsd,
        priceLKR: parsedLkr,
        icon: form.icon,
        isBookableAddon: form.isBookableAddon,
        isActive: form.isActive,
      };

      if (editingId) {
        const updated = await updateExperience(editingId, payload);
        setExperiences((prev) =>
          prev.map((item) => (item._id === updated._id ? updated : item))
        );
        showToast(`Updated "${updated.name}".`);
      } else {
        const created = await createExperience(payload);
        setExperiences((prev) => [...prev, created]);
        showToast(`Added "${created.name}" to Experiences & Add-ons.`);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to save experience.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleField = async (
    item: Experience,
    field: 'isActive' | 'isBookableAddon'
  ) => {
    setBusyId(item._id);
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
      setError(extractApiErrorMessage(err, 'Unable to update experience.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: Experience) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) {
      return;
    }
    setBusyId(item._id);
    setError(null);
    try {
      await deleteExperience(item._id);
      setExperiences((prev) => prev.filter((x) => x._id !== item._id));
      showToast(`Deleted "${item.name}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to delete experience.'));
    } finally {
      setBusyId(null);
    }
  };

  const activeBookableCount = experiences.filter(
    (item) => item.isActive && item.isBookableAddon
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label">Guest Enhancements</span>
          <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
            Experiences & Booking Add-ons
          </h1>
          <p className="mt-1 text-sm text-charcoal-muted">
            Control optional transfers, curated dining, and excursions shown in
            the guest Booking Modal. When none are active, the add-ons section
            is hidden automatically.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadExperiences()}
            disabled={isLoading}
            className="btn-outline py-2 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-terracotta py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            Add Experience / Add-on
          </button>
        </div>
      </div>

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
              {activeBookableCount === 0
                ? 'Add an active bookable experience below to display optional add-ons to guests.'
                : 'Guests can toggle these optional items when configuring their stay.'}
            </p>
          </div>
        </div>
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

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-terracotta/30 bg-white p-6 shadow-luxury"
        >
          <div className="flex items-center justify-between border-b border-forest/10 pb-4">
            <h2 className="font-serif text-2xl font-medium text-forest">
              {editingId ? 'Edit Experience / Add-on' : 'New Experience / Add-on'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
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
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g., Private Airport Pickup (Colombo BIA)"
                className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                Short Description
              </span>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="e.g., Private luxury A/C SUV transfer directly to Sigiriya"
                className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                Price (USD) *
              </span>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={form.priceUSD}
                onChange={(e) => handleUsdChange(e.target.value)}
                placeholder="45"
                className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                Price (LKR) — Auto-calculated at {usdToLkrRate.toFixed(2)}{' '}
                LKR/USD
              </span>
              <input
                type="number"
                min="0"
                step="100"
                value={form.priceLKR}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, priceLKR: e.target.value }))
                }
                placeholder="13500"
                className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
              />
            </label>

            {/* Icon Picker */}
            <div className="sm:col-span-2">
              <span className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                Icon
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {ICON_OPTIONS.map(({ key, label, Icon }) => {
                  const active = form.icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, icon: key }))}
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
                  checked={form.isBookableAddon}
                  onChange={(e) =>
                    setForm((prev) => ({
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
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, isActive: e.target.checked }))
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
                setShowForm(false);
                setEditingId(null);
              }}
              className="btn-outline py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="btn-primary py-2 text-xs"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingId ? 'Save Changes' : 'Create Experience'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {isLoading ? (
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
            Your guest Booking Modal currently stays minimal and clean without
            an add-ons section. Add curated experiences or airport transfers
            whenever you want guests to select them during booking.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-terracotta mt-6 py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            Create Your First Add-on
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {experiences.map((item) => {
            const Icon = getIconComponent(item.icon);
            const busy = busyId === item._id;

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
                          ${item.priceUSD.toLocaleString()} USD &middot; LKR{' '}
                          {item.priceLKR.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        disabled={busy}
                        aria-label={`Edit ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-forest/15 text-forest hover:bg-cream"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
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
                    onClick={() => void handleToggleField(item, 'isActive')}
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
                      void handleToggleField(item, 'isBookableAddon')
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
  );
}

export default AdminExperiencesPage;
