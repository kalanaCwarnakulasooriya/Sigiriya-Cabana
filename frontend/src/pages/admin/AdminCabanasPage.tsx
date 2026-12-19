import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { fetchCabanas } from '@/api/endpoints';
import { deleteCabana, updateCabanaStatus } from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { SmartImage } from '@/components/common/SmartImage';
import { EditCabanaModal } from '@/components/admin/EditCabanaModal';
import type { Cabana, CabanaStatus } from '@/types';

const STATUSES: CabanaStatus[] = ['Available', 'Coming Soon', 'Maintenance'];

const STATUS_BADGE_STYLES: Record<CabanaStatus, string> = {
  Available: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Coming Soon': 'bg-terracotta-100 text-terracotta-800 border-terracotta-200',
  Maintenance: 'bg-slate-200 text-slate-700 border-slate-300',
};

export function AdminCabanasPage() {
  const { admin } = useAdminAuth();
  const { convertUsdToLkr } = useCurrency();
  const canManageStructure = admin?.role === 'super_admin';
  const [cabanas, setCabanas] = useState<Cabana[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCabana, setEditingCabana] = useState<Cabana | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadCabanas = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchCabanas();
      setCabanas(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load cabanas.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCabanas();
  }, [loadCabanas]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleStatusChange = async (cabana: Cabana, nextStatus: CabanaStatus) => {
    if (cabana.status === nextStatus) return;
    setTogglingId(cabana._id);
    setError(null);
    try {
      const updated = await updateCabanaStatus(cabana._id, nextStatus);
      setCabanas((prev) =>
        prev.map((c) => (c._id === updated._id ? updated : c))
      );
      showToast(`"${cabana.name}" is now marked as ${nextStatus}.`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to update cabana status.'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteCabana = async (cabana: Cabana) => {
    if (
      !window.confirm(
        `Delete "${cabana.name}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(cabana._id);
    setError(null);
    try {
      await deleteCabana(cabana._id);
      setCabanas((prev) => prev.filter((c) => c._id !== cabana._id));
      showToast(`Deleted "${cabana.name}".`);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to delete cabana. Ensure no active bookings exist for this cabana.'
        )
      );
    } finally {
      setDeletingId(null);
    }
  };

  const openCreateModal = () => {
    setEditingCabana(null);
    setEditorOpen(true);
  };

  const openEditModal = (cabana: Cabana) => {
    setEditingCabana(cabana);
    setEditorOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="sticky top-[65px] z-20 -mx-5 -mt-5 border-b border-[#E5DFD5]/80 bg-[#FAF8F5]/95 px-5 pb-4 pt-5 backdrop-blur-sm sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-5 sm:pt-6 lg:top-0 lg:-mx-10 lg:-mt-10 lg:px-10 lg:pb-5 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow-label">Sanctuary Inventory</span>
            <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
              Manage Cabanas
            </h1>
            <p className="mt-1 text-sm text-charcoal-muted">
              Add new sanctuaries, switch availability in one click, or update
              rates, amenities, and gallery photos.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadCabanas()}
              disabled={isLoading}
              className="btn-outline py-2 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            {canManageStructure && (
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-terracotta py-2.5 text-xs"
              >
                <Plus className="h-4 w-4" />
                Add New Cabana
              </button>
            )}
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

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
        </div>
      ) : (
        <div className="grid gap-6">
          {cabanas.map((cabana) => {
            const isUpdatingStatus = togglingId === cabana._id;

            return (
              <div
                key={cabana._id}
                className="overflow-hidden rounded-3xl border border-forest/12 bg-white shadow-luxury-sm transition-shadow hover:shadow-luxury"
              >
                <div className="grid lg:grid-cols-12">
                  {/* Cover Thumbnail */}
                  <div className="relative h-56 bg-forest-900 lg:col-span-4 lg:h-auto">
                    <SmartImage
                      src={cabana.images[0] || ''}
                      alt={cabana.name}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`absolute left-3.5 top-3.5 inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold shadow-sm ${STATUS_BADGE_STYLES[cabana.status]}`}
                    >
                      {cabana.status}
                    </span>
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-forest-950/70 px-2.5 py-1 text-[11px] font-medium text-cream backdrop-blur-sm">
                      <ImageIcon className="h-3 w-3 text-gold-light" />
                      {cabana.images.length} photos
                    </span>
                  </div>

                  {/* Content & Controls */}
                  <div className="flex flex-col justify-between p-6 lg:col-span-8">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <h2 className="font-serif text-2xl font-medium text-forest sm:text-3xl">
                            {cabana.name}
                          </h2>
                          <p className="mt-0.5 text-sm italic text-terracotta-700">
                            {cabana.tagline}
                          </p>
                        </div>

                        <div className="text-left sm:text-right">
                          <p className="font-serif text-2xl font-semibold text-forest">
                            ${cabana.priceUSD}{' '}
                            <span className="font-sans text-xs font-normal text-charcoal-muted">
                              / night
                            </span>
                          </p>
                          <p className="text-xs text-charcoal-muted">
                            Rs.{' '}
                            {convertUsdToLkr(cabana.priceUSD).toLocaleString()}{' '}
                            &middot;{' '}
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              Max {cabana.maxGuests}
                            </span>
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-charcoal-muted sm:text-sm">
                        {cabana.description}
                      </p>

                      {cabana.amenities.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {cabana.amenities.slice(0, 5).map((item) => (
                            <span
                              key={item}
                              className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium text-forest"
                            >
                              {item}
                            </span>
                          ))}
                          {cabana.amenities.length > 5 && (
                            <span className="rounded-full bg-cream-soft px-2.5 py-1 text-[11px] text-charcoal-muted">
                              +{cabana.amenities.length - 5} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* One-Click Status Switcher + Edit Button */}
                    <div className="mt-6 flex flex-col gap-4 border-t border-forest/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
                          One-Click Status Switcher
                        </span>
                        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-forest/12 bg-cream p-1">
                          {STATUSES.map((statusOpt) => {
                            const active = cabana.status === statusOpt;
                            return (
                              <button
                                key={statusOpt}
                                type="button"
                                disabled={isUpdatingStatus}
                                onClick={() =>
                                  void handleStatusChange(cabana, statusOpt)
                                }
                                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all disabled:opacity-60 ${
                                  active
                                    ? statusOpt === 'Available'
                                      ? 'bg-emerald-600 text-white shadow-sm'
                                      : statusOpt === 'Coming Soon'
                                        ? 'bg-terracotta text-white shadow-sm'
                                        : 'bg-slate-700 text-white shadow-sm'
                                    : 'text-forest/70 hover:bg-white hover:text-forest'
                                }`}
                              >
                                {statusOpt}
                              </button>
                            );
                          })}
                          {isUpdatingStatus && (
                            <Loader2 className="mx-1.5 h-3.5 w-3.5 animate-spin text-terracotta" />
                          )}
                        </div>
                      </div>

                      {canManageStructure && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cabana)}
                            className="btn-primary py-2.5 text-xs sm:text-sm"
                          >
                            <Edit3 className="h-4 w-4" />
                            Edit Details & Photos
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === cabana._id}
                            onClick={() => void handleDeleteCabana(cabana)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60 sm:text-sm"
                          >
                            {deletingId === cabana._id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EditCabanaModal
        isOpen={editorOpen}
        cabana={editingCabana}
        onClose={() => {
          setEditorOpen(false);
          setEditingCabana(null);
        }}
        onSaved={(saved, isNew) => {
          if (isNew) {
            setCabanas((prev) => [...prev, saved]);
            showToast(`Added new cabana "${saved.name}".`);
          } else {
            setCabanas((prev) =>
              prev.map((c) => (c._id === saved._id ? saved : c))
            );
            showToast(`Saved changes to "${saved.name}".`);
          }
        }}
      />
    </div>
  );
}
