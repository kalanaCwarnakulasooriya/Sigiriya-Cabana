import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createCabana,
  deleteUploadedImage,
  updateCabana,
  uploadMultipleImages,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useCurrency } from '@/context/CurrencyContext';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import { SmartImage } from '@/components/common/SmartImage';
import {
  normalizeAmenityLabel,
  normalizeCabanaDescription,
  sanitizeTropicalCabanaImage,
} from '@/utils/resortHelpers';
import type { Cabana, CabanaStatus } from '@/types';

interface EditCabanaModalProps {
  isOpen: boolean;
  cabana: Cabana | null;
  onClose: () => void;
  onSaved: (saved: Cabana, isNew: boolean) => void;
}

const PRESET_AMENITIES = [
  'Private Plunge Pool',
  'Sigiriya Rock View Deck',
  'Solar-Powered Whisper A/C',
  'High-Speed Starlink Wi-Fi',
  'Outdoor Monsoon Rain Shower',
  'Hot Water',
  'King Four-Poster Organic Linen Bed',
  'Private Balcony / Veranda',
  'Complimentary Morning Ceylon Bed Tea',
  'Artisanal Ceylon Tea & Espresso Bar',
  'Complimentary Bicycles',
  'Dedicated Personal Butler Service',
];

const STATUS_SELECT_OPTIONS: readonly LuxurySelectOption<CabanaStatus>[] = [
  { value: 'Available', label: 'Available' },
  { value: 'Coming Soon', label: 'Coming Soon' },
  { value: 'Maintenance', label: 'Maintenance' },
];

export function EditCabanaModal({
  isOpen,
  cabana,
  onClose,
  onSaved,
}: EditCabanaModalProps) {
  const { usdToLkrRate } = useCurrency();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isCreateMode = !cabana;

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [priceUSD, setPriceUSD] = useState(0);
  const [priceLKR, setPriceLKR] = useState(0);
  const [maxGuests, setMaxGuests] = useState(2);
  const [status, setStatus] = useState<CabanaStatus>('Available');
  const [amenities, setAmenities] = useState<string[]>([]);
  const [customAmenity, setCustomAmenity] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [externalImageUrl, setExternalImageUrl] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (cabana) {
      setName(cabana.name);
      setTagline(cabana.tagline);
      setDescription(normalizeCabanaDescription(cabana.description));
      setPriceUSD(cabana.priceUSD);
      setPriceLKR(Math.round(cabana.priceUSD * usdToLkrRate));
      setMaxGuests(cabana.maxGuests);
      setStatus(cabana.status);
      setAmenities((cabana.amenities || []).map(normalizeAmenityLabel));
      setImages((cabana.images || []).map(sanitizeTropicalCabanaImage));
    } else {
      setName('');
      setTagline('');
      setDescription('');
      setPriceUSD(240);
      setPriceLKR(Math.round(240 * usdToLkrRate));
      setMaxGuests(2);
      setStatus('Available');
      setAmenities([
        'Complimentary Morning Ceylon Bed Tea',
        'High-Speed Starlink Wi-Fi',
        'Solar-Powered Whisper A/C',
      ]);
      setImages([]);
    }

    setCustomAmenity('');
    setExternalImageUrl('');
    setError(null);

    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, cabana, onClose, usdToLkrRate]);

  const allChecklistOptions = Array.from(
    new Set([...PRESET_AMENITIES, ...amenities])
  );

  const toggleAmenity = (item: string) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const handleAddCustomAmenity = () => {
    const trimmed = customAmenity.trim();
    if (!trimmed) return;
    if (!amenities.includes(trimmed)) {
      setAmenities((prev) => [...prev, trimmed]);
    }
    setCustomAmenity('');
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadMultipleImages(Array.from(files));
      const newUrls = uploaded.map((u) => u.url);
      setImages((prev) => [...prev, ...newUrls]);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Image upload failed. Only JPEG, PNG, WebP, or AVIF images under 5MB are allowed.'
        )
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddExternalUrl = () => {
    const trimmed = externalImageUrl.trim();
    if (!trimmed) return;
    if (!images.includes(trimmed)) {
      setImages((prev) => [...prev, trimmed]);
    }
    setExternalImageUrl('');
  };

  const handleMakeCover = (index: number) => {
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      return [picked, ...next];
    });
  };

  const handleRemoveImage = async (imgUrl: string, index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    // Also clean up locally uploaded file from /uploads if applicable
    if (imgUrl.startsWith('/uploads/')) {
      const filename = imgUrl.replace('/uploads/', '');
      if (filename) {
        try {
          await deleteUploadedImage(filename);
        } catch {
          // Non-fatal if already removed
        }
      }
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !tagline.trim() || !description.trim()) {
      setError('Name, tagline, and description are required.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        priceUSD: Number(priceUSD),
        priceLKR: Number(priceLKR) || Math.round(Number(priceUSD) * usdToLkrRate),
        maxGuests: Number(maxGuests),
        status,
        amenities,
        images,
      };

      if (cabana) {
        const updated = await updateCabana(cabana._id, payload);
        onSaved(updated, false);
      } else {
        const created = await createCabana(payload);
        onSaved(created, true);
      }
      onClose();
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          cabana ? 'Failed to update cabana.' : 'Failed to create new cabana.'
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-cabana-heading"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-forest-950/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-gold/25 bg-cream shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-forest/10 bg-white px-6 py-4">
              <div>
                <span className="eyebrow-label text-[10px]">
                  {isCreateMode ? 'New Sanctuary' : 'Edit Cabana'}
                </span>
                <h2
                  id="edit-cabana-heading"
                  className="font-serif text-2xl font-medium text-forest"
                >
                  {isCreateMode ? 'Add New Cabana' : cabana.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close edit cabana modal"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-forest/15 text-forest hover:bg-cream-soft"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form
              onSubmit={handleSave}
              className="overflow-y-auto p-6 space-y-6"
            >
              {/* Basic Info */}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Cabana Name *
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-white px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:outline-none"
                  />
                </label>

                <LuxurySelect
                  id="cabana-availability-status"
                  label="Availability Status"
                  labelClassName="block text-xs font-semibold uppercase tracking-wider text-forest/80"
                  variant="field"
                  value={status}
                  options={STATUS_SELECT_OPTIONS}
                  onChange={setStatus}
                />

                <label className="block sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Tagline *
                  </span>
                  <input
                    type="text"
                    required
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-white px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Description *
                  </span>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-white px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:outline-none"
                  />
                </label>
              </div>

              {/* Pricing & Capacity */}
              <div className="grid gap-4 rounded-2xl border border-forest/10 bg-white p-4 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Nightly Rate (USD $)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    required
                    value={priceUSD}
                    onChange={(e) => {
                      const nextUsd = Number(e.target.value);
                      setPriceUSD(nextUsd);
                      if (Number.isFinite(nextUsd) && nextUsd >= 0) {
                        setPriceLKR(Math.round(nextUsd * usdToLkrRate));
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2 text-sm font-semibold text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                      Nightly Rate (LKR Rs.)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPriceLKR(Math.round(priceUSD * usdToLkrRate))
                      }
                      className="text-[10px] font-semibold text-terracotta-700 hover:underline"
                    >
                      Auto ({usdToLkrRate.toFixed(2)}x)
                    </button>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    required
                    value={priceLKR}
                    onChange={(e) => setPriceLKR(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2 text-sm font-semibold text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest/80">
                    Max Guests
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={maxGuests}
                    onChange={(e) => setMaxGuests(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2 text-sm font-semibold text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                </label>
              </div>

              {/* Amenities Checklist */}
              <div className="rounded-2xl border border-forest/10 bg-white p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-forest">
                  Amenities Checklist ({amenities.length} selected)
                </h3>

                <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {allChecklistOptions.map((item) => {
                    const checked = amenities.includes(item);
                    return (
                      <label
                        key={item}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-forest/30 bg-forest/5 font-medium text-forest'
                            : 'border-forest/10 bg-cream/60 text-charcoal-muted hover:bg-cream'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAmenity(item)}
                          className="h-3.5 w-3.5 rounded accent-forest"
                        />
                        <span className="truncate">{item}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Add custom amenity */}
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={customAmenity}
                    onChange={(e) => setCustomAmenity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomAmenity();
                      }
                    }}
                    placeholder="Add custom amenity (e.g., Private Hammock)"
                    className="flex-1 rounded-xl border border-forest/15 bg-cream px-3.5 py-2 text-xs text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomAmenity}
                    className="inline-flex items-center gap-1 rounded-xl border border-forest/20 bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-cream-soft"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {/* Photo Gallery & Local Upload Manager */}
              <div className="rounded-2xl border border-forest/10 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-forest">
                      Cabana Photos ({images.length})
                    </h3>
                    <p className="text-[11px] text-charcoal-muted">
                      Upload local images via `/api/upload` or paste external
                      URLs. First photo is the cover image.
                    </p>
                  </div>

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      multiple
                      onChange={(e) => void handleFileUpload(e.target.files)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-cream transition-colors hover:bg-forest-700 disabled:opacity-60"
                    >
                      {isUploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {isUploading ? 'Uploading...' : 'Upload Photos'}
                    </button>
                  </div>
                </div>

                {/* External URL Input */}
                <div className="mt-3 flex gap-2">
                  <input
                    type="url"
                    value={externalImageUrl}
                    onChange={(e) => setExternalImageUrl(e.target.value)}
                    placeholder="Or paste an external image URL (https://...)"
                    className="flex-1 rounded-xl border border-forest/15 bg-cream px-3.5 py-2 text-xs text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddExternalUrl}
                    className="inline-flex items-center gap-1 rounded-xl border border-forest/20 bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-cream-soft"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Add URL
                  </button>
                </div>

                {/* Photo Previews */}
                {images.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {images.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        className="group relative overflow-hidden rounded-xl border border-forest/15 bg-forest-900"
                      >
                        <div className="h-28 w-full">
                          <SmartImage
                            src={img}
                            alt={`${name} photo ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </div>

                        {idx === 0 && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-forest/90 px-2 py-0.5 text-[10px] font-semibold text-gold-light">
                            <Star className="h-2.5 w-2.5 fill-current" />
                            Cover
                          </span>
                        )}

                        <div className="flex items-center justify-between gap-1 bg-white px-2 py-1.5 text-[10px]">
                          {idx > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleMakeCover(idx)}
                              className="font-semibold text-forest hover:text-terracotta-700"
                            >
                              Make Cover
                            </button>
                          ) : (
                            <span className="truncate text-charcoal-muted">
                              {img.startsWith('/uploads/')
                                ? 'Uploaded'
                                : 'External URL'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleRemoveImage(img, idx)}
                            aria-label="Delete photo"
                            className="rounded p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl border border-dashed border-forest/20 py-6 text-center text-xs text-charcoal-muted">
                    No photos yet. Upload local photos or paste image URLs
                    above.
                  </p>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Footer Buttons */}
              <div className="flex flex-col-reverse justify-end gap-3 border-t border-forest/10 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-outline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="btn-terracotta disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSaving
                    ? isCreateMode
                      ? 'Creating Cabana...'
                      : 'Saving Changes...'
                    : isCreateMode
                      ? 'Create Cabana'
                      : 'Save Cabana Changes'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
