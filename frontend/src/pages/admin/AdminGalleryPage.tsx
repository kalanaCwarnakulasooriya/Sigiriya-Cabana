import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { fetchGalleryItems } from '@/api/endpoints';
import {
  createGalleryItem,
  deleteGalleryItem,
  deleteUploadedImage,
  updateGalleryItem,
  uploadSingleImage,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { SmartImage } from '@/components/common/SmartImage';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import type { GalleryCategory, GalleryItem } from '@/types';

type GalleryFilter = 'All' | GalleryCategory;

const FILTER_TABS: GalleryFilter[] = [
  'All',
  'Cabana',
  'Nature & Views',
  'Tea & Rituals',
];

const CATEGORY_OPTIONS: readonly LuxurySelectOption<GalleryCategory>[] = [
  { value: 'Cabana', label: 'Cabana' },
  { value: 'Nature & Views', label: 'Nature & Views' },
  { value: 'Tea & Rituals', label: 'Tea & Rituals' },
];

interface GalleryFormState {
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  isVisible: boolean;
}

const EMPTY_FORM: GalleryFormState = {
  title: '',
  category: 'Cabana',
  imageUrl: '',
  isVisible: true,
};

export function AdminGalleryPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<GalleryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<GalleryFilter>('All');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<GalleryFormState>(EMPTY_FORM);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadGallery = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchGalleryItems();
      setItems(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load gallery items.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const counts = useMemo(
    () => ({
      All: items.length,
      Cabana: items.filter((i) => i.category === 'Cabana').length,
      'Nature & Views': items.filter((i) => i.category === 'Nature & Views')
        .length,
      'Tea & Rituals': items.filter((i) => i.category === 'Tea & Rituals')
        .length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    if (activeFilter === 'All') return items;
    return items.filter((item) => item.category === activeFilter);
  }, [items, activeFilter]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setError(null);
  };

  const openEditForm = (item: GalleryItem) => {
    setEditingId(item._id);
    setForm({
      title: item.title,
      category: item.category,
      imageUrl: item.imageUrl,
      isVisible: item.isVisible,
    });
    setShowForm(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadSingleImage(file);
      setForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Image upload failed. Only JPEG, PNG, WebP, or AVIF images under 5MB are allowed.'
        )
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError('Please enter a caption / title for this photo.');
      return;
    }
    if (!form.imageUrl.trim()) {
      setError('Please upload a photo or paste an image URL.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        imageUrl: form.imageUrl.trim(),
        isVisible: form.isVisible,
      };

      if (editingId) {
        const updated = await updateGalleryItem(editingId, payload);
        setItems((prev) =>
          prev.map((item) => (item._id === updated._id ? updated : item))
        );
        showToast(`Updated "${updated.title}".`);
      } else {
        const created = await createGalleryItem(payload);
        setItems((prev) => [...prev, created]);
        showToast(`Added "${created.title}" to Moments at the Sanctuary.`);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to save gallery photo.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleVisibility = async (item: GalleryItem) => {
    setBusyId(item._id);
    setError(null);
    try {
      const updated = await updateGalleryItem(item._id, {
        isVisible: !item.isVisible,
      });
      setItems((prev) =>
        prev.map((x) => (x._id === updated._id ? updated : x))
      );
      showToast(
        `"${updated.title}" is now ${
          updated.isVisible ? 'visible on the public gallery' : 'hidden'
        }.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to update visibility.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: GalleryItem) => {
    if (!window.confirm(`Delete gallery photo "${item.title}"?`)) {
      return;
    }
    setBusyId(item._id);
    setError(null);
    try {
      await deleteGalleryItem(item._id);
      setItems((prev) => prev.filter((x) => x._id !== item._id));

      if (item.imageUrl.startsWith('/uploads/')) {
        const filename = item.imageUrl.replace('/uploads/', '');
        if (filename) {
          try {
            await deleteUploadedImage(filename);
          } catch {
            // Ignore non-fatal file cleanup errors
          }
        }
      }

      showToast(`Deleted "${item.title}" from the gallery.`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to delete gallery photo.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="sticky top-[65px] z-20 -mx-5 -mt-5 border-b border-[#E5DFD5]/80 bg-[#FAF8F5]/95 px-5 pb-4 pt-5 backdrop-blur-sm sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-5 sm:pt-6 lg:top-0 lg:-mx-10 lg:-mt-10 lg:px-10 lg:pb-5 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow-label">Visual Journal</span>
            <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
              Gallery Manager
            </h1>
            <p className="mt-1 text-sm text-charcoal-muted">
              Upload, organize, hide, or remove photos displayed in the public
              “Moments at the Sanctuary” gallery.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadGallery()}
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
              Add Gallery Photo
            </button>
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

      {/* Create / Edit Gallery Photo Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-terracotta/30 bg-white p-6 shadow-luxury"
        >
          <div className="flex items-center justify-between border-b border-forest/10 pb-4">
            <h2 className="font-serif text-2xl font-medium text-forest">
              {editingId ? 'Edit Gallery Photo' : 'Add New Gallery Photo'}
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

          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                  Caption / Title *
                </span>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g., Morning Mist Over Sigiriya Lion Rock"
                  className="mt-1.5 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                />
              </label>

              <LuxurySelect
                id="gallery-category"
                label="Category *"
                labelClassName="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted"
                variant="field"
                value={form.category}
                options={CATEGORY_OPTIONS}
                onChange={(nextCategory) =>
                  setForm((prev) => ({ ...prev, category: nextCategory }))
                }
              />

              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                  Photo Upload or URL *
                </span>
                <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    required
                    value={form.imageUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                    }
                    placeholder="/uploads/... or https://..."
                    className="flex-1 rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-outline whitespace-nowrap py-2.5 text-xs disabled:opacity-60"
                  >
                    {isUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {isUploading ? 'Uploading...' : 'Upload Photo'}
                  </button>
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-forest">
                <input
                  type="checkbox"
                  checked={form.isVisible}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, isVisible: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-forest/30 text-forest accent-forest"
                />
                Visible in public “Moments at the Sanctuary” gallery
              </label>
            </div>

            {/* Live Preview */}
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                Live Card Preview
              </span>
              <div className="relative mt-1.5 h-60 overflow-hidden rounded-2xl border border-forest/15 bg-forest-900">
                {form.imageUrl ? (
                  <SmartImage
                    src={form.imageUrl}
                    alt={form.title || 'Gallery preview'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-cream/60">
                    <Camera className="h-8 w-8" />
                    <span className="mt-2 text-xs">
                      Upload a photo or paste a URL to preview
                    </span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 via-forest-950/15 to-transparent" />
                <div className="absolute inset-x-4 bottom-4">
                  <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-light backdrop-blur-sm">
                    {form.category}
                  </span>
                  <p className="mt-1 font-serif text-xl font-medium text-cream">
                    {form.title || 'Photo Caption Preview'}
                  </p>
                </div>
              </div>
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
              disabled={isSaving || isUploading}
              className="btn-primary py-2 text-xs disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingId ? 'Save Changes' : 'Add to Gallery'}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const active = activeFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveFilter(tab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-forest text-cream shadow-sm'
                  : 'border border-forest/12 bg-white text-forest/75 hover:bg-cream-soft hover:text-forest'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active
                    ? 'bg-white/20 text-gold-light'
                    : 'bg-cream text-forest/70'
                }`}
              >
                {counts[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Gallery Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-forest/20 bg-white p-12 text-center">
          <Camera className="mx-auto h-9 w-9 text-terracotta/70" />
          <h3 className="mt-3 font-serif text-2xl font-medium text-forest">
            No Gallery Photos in This Category
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-charcoal-muted">
            Upload curated cabana architecture, Sigiriya nature views, or Ceylon
            tea ritual moments to showcase on the homepage.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-terracotta mt-6 py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            Add Gallery Photo
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const busy = busyId === item._id;
            return (
              <div
                key={item._id}
                className={`group overflow-hidden rounded-2xl border bg-white shadow-luxury-sm transition-all ${
                  item.isVisible
                    ? 'border-forest/12'
                    : 'border-stone-200 opacity-75'
                }`}
              >
                <div className="relative h-52 overflow-hidden bg-forest-900">
                  <SmartImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-forest-950/75 via-transparent to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-forest-950/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-light backdrop-blur-md">
                    {item.category}
                  </span>
                  {!item.isVisible && (
                    <span className="absolute right-3 top-3 rounded-full bg-stone-900/80 px-2.5 py-1 text-[10px] font-semibold text-stone-200 backdrop-blur-md">
                      Hidden
                    </span>
                  )}
                </div>

                <div className="p-4">
                  <h3 className="line-clamp-2 font-serif text-lg font-semibold text-forest">
                    {item.title}
                  </h3>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-forest/10 pt-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleVisibility(item)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                        item.isVisible
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-stone-200 bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {item.isVisible ? (
                        <>
                          <Eye className="h-3 w-3" />
                          Visible
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" />
                          Hidden
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditForm(item)}
                        aria-label={`Edit ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-forest/15 text-forest hover:bg-cream"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(item)}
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
  );
}

export default AdminGalleryPage;
