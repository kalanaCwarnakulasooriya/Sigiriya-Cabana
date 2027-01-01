import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  Ban,
  Banknote,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Landmark,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { fetchCabanas } from '@/api/endpoints';
import {
  approveBooking,
  createManualDateBlock,
  deleteBooking,
  fetchAllBookings,
  rejectBooking,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage, resolveMediaUrl } from '@/api/client';
import { BookingDocumentTemplate } from '@/components/BookingDocumentTemplate';
import { downloadElementAsPdf } from '@/utils/bookingPdf';
import {
  LuxuryDatePicker,
  rangeHasBlockedNight,
} from '@/components/LuxuryDatePicker';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import { calculateNights, formatInputDate } from '@/utils/resortHelpers';
import type { Booking, Cabana } from '@/types';

type BookingFilterTab =
  | 'All'
  | 'Pending'
  | 'Confirmed'
  | 'Cancelled'
  | 'Manual Blocks';

const FILTER_TABS: BookingFilterTab[] = [
  'All',
  'Pending',
  'Confirmed',
  'Cancelled',
  'Manual Blocks',
];

const BLOCK_SOURCES = [
  'Airbnb Booking',
  'Booking.com Reservation',
  'Walk-in / Phone Guest',
  'Owner / Maintenance Hold',
];

const BLOCK_SOURCE_OPTIONS: readonly LuxurySelectOption<string>[] =
  BLOCK_SOURCES.map((src) => ({ value: src, label: src }));

const formatShortDate = (iso: string) => (iso ? iso.slice(0, 10) : '');

const addOneDayIso = (iso: string): string => {
  if (!iso) return '';
  const next = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(next.getTime())) return '';
  next.setDate(next.getDate() + 1);
  return formatInputDate(next);
};

const expandRangeToIsoNights = (
  checkInIso: string,
  checkOutIso: string
): string[] => {
  const startStr = formatShortDate(checkInIso);
  const endStr = formatShortDate(checkOutIso);
  const nights = calculateNights(startStr, endStr);
  if (nights < 1) return [];

  const startUtc = new Date(`${startStr}T00:00:00Z`);
  if (Number.isNaN(startUtc.getTime())) return [];

  const dates: string[] = [];
  for (let i = 0; i < nights; i++) {
    const night = new Date(startUtc.getTime() + i * 24 * 60 * 60 * 1000);
    dates.push(night.toISOString().slice(0, 10));
  }
  return dates;
};

const getCabanaName = (booking: Booking): string => {
  if (booking.cabanaId && typeof booking.cabanaId === 'object') {
    return booking.cabanaId.name;
  }
  return 'Cabana';
};

const getCabanaIdStr = (booking: Booking): string => {
  if (booking.cabanaId && typeof booking.cabanaId === 'object') {
    return booking.cabanaId._id;
  }
  return String(booking.cabanaId || '');
};

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [cabanas, setCabanas] = useState<Cabana[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [activeTab, setActiveTab] = useState<BookingFilterTab>('All');
  const [cabanaFilter, setCabanaFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [receiptExportBooking, setReceiptExportBooking] =
    useState<Booking | null>(null);
  const adminReceiptRef = useRef<HTMLDivElement | null>(null);

  // Manual Date Blocker Form
  const todayStr = useMemo(() => formatInputDate(new Date()), []);
  const [blockCabanaId, setBlockCabanaId] = useState('');
  const [blockCheckIn, setBlockCheckIn] = useState('');
  const [blockCheckOut, setBlockCheckOut] = useState('');
  const [activeCalendar, setActiveCalendar] = useState<
    'checkIn' | 'checkOut' | null
  >(null);
  const [blockSource, setBlockSource] = useState(BLOCK_SOURCES[0]);
  const [blockNotes, setBlockNotes] = useState('');
  const [isBlocking, setIsBlocking] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [bookingsData, cabanasData] = await Promise.all([
        fetchAllBookings(),
        fetchCabanas(),
      ]);
      setBookings(bookingsData);
      setCabanas(cabanasData);
      if (cabanasData.length > 0 && !blockCabanaId) {
        setBlockCabanaId(cabanasData[0]._id);
      }
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Failed to load bookings and cabanas.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [blockCabanaId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Tab counts
  const counts = useMemo(() => {
    return {
      All: bookings.length,
      Pending: bookings.filter((b) => !b.isManualBlock && b.status === 'Pending')
        .length,
      Confirmed: bookings.filter(
        (b) => !b.isManualBlock && b.status === 'Confirmed'
      ).length,
      Cancelled: bookings.filter((b) => b.status === 'Cancelled').length,
      'Manual Blocks': bookings.filter((b) => b.isManualBlock).length,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (activeTab === 'Pending' && (b.isManualBlock || b.status !== 'Pending'))
        return false;
      if (
        activeTab === 'Confirmed' &&
        (b.isManualBlock || b.status !== 'Confirmed')
      )
        return false;
      if (activeTab === 'Cancelled' && b.status !== 'Cancelled') return false;
      if (activeTab === 'Manual Blocks' && !b.isManualBlock) return false;

      if (cabanaFilter !== 'ALL' && getCabanaIdStr(b) !== cabanaFilter) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const ref = (
          b.bookingReference || `SC-${b._id.slice(-6).toUpperCase()}`
        ).toLowerCase();
        const matches =
          b.guestName.toLowerCase().includes(q) ||
          b.guestEmail.toLowerCase().includes(q) ||
          b.guestPhone.toLowerCase().includes(q) ||
          getCabanaName(b).toLowerCase().includes(q) ||
          (b.transactionId || '').toLowerCase().includes(q) ||
          ref.includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [bookings, activeTab, cabanaFilter, searchTerm]);

  const cabanaSelectOptions = useMemo<readonly LuxurySelectOption<string>[]>(
    () =>
      cabanas.map((c) => ({
        value: c._id,
        label: `${c.name} (${c.status})`,
      })),
    [cabanas]
  );

  const cabanaFilterOptions = useMemo<readonly LuxurySelectOption<string>[]>(
    () => [
      { value: 'ALL', label: 'All Cabanas' },
      ...cabanas.map((c) => ({
        value: c._id,
        label: c.name,
      })),
    ],
    [cabanas]
  );

  const activeManualBlocks = useMemo(
    () =>
      bookings
        .filter((b) => b.isManualBlock && b.status !== 'Cancelled')
        .sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    [bookings]
  );

  // Trigger direct PDF download once the off-screen official receipt template mounts
  useEffect(() => {
    if (!receiptExportBooking) return;
    let cancelled = false;

    const runExport = async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (cancelled || !adminReceiptRef.current) return;
      try {
        const refCode = (
          receiptExportBooking.bookingReference ||
          `JL-${receiptExportBooking._id.slice(-4).toUpperCase()}`
        ).replace(/[^A-Za-z0-9_-]/g, '');
        await downloadElementAsPdf(
          adminReceiptRef.current,
          `Jungle-Life-Official-Receipt-${refCode}.pdf`
        );
        if (!cancelled) {
          showToast(
            `Downloaded Official Payment Receipt for ${receiptExportBooking.guestName}.`
          );
        }
      } catch {
        if (!cancelled) {
          setError('Unable to generate the Official Payment Receipt PDF.');
        }
      } finally {
        if (!cancelled) {
          setReceiptExportBooking(null);
        }
      }
    };

    void runExport();
    return () => {
      cancelled = true;
    };
  }, [receiptExportBooking]);

  // Actions
  const handleApprove = async (
    booking: Booking,
    options?: { markAsPaid?: boolean }
  ) => {
    setBusyId(booking._id);
    setError(null);
    try {
      const updated = await approveBooking(booking._id, options);
      setBookings((prev) =>
        prev.map((b) => (b._id === updated._id ? updated : b))
      );
      showToast(
        options?.markAsPaid
          ? `Verified payment & confirmed booking for ${booking.guestName}.`
          : `Confirmed booking for ${booking.guestName}.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to approve booking.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (booking: Booking) => {
    if (booking.paymentStatus === 'paid') return;
    setBusyId(booking._id);
    setError(null);
    try {
      const updated = await rejectBooking(booking._id);
      setBookings((prev) =>
        prev.map((b) => (b._id === updated._id ? updated : b))
      );
      showToast(
        `Cancelled booking for ${booking.guestName}. Dates are now open.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to cancel booking.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (booking: Booking) => {
    if (booking.paymentStatus === 'paid') return;
    const label = booking.isManualBlock
      ? `manual date block (${formatShortDate(booking.checkIn)} → ${formatShortDate(booking.checkOut)})`
      : `booking for ${booking.guestName}`;
    if (!window.confirm(`Permanently delete this ${label}?`)) return;

    setBusyId(booking._id);
    setError(null);
    try {
      await deleteBooking(booking._id);
      setBookings((prev) => prev.filter((b) => b._id !== booking._id));
      showToast(
        booking.isManualBlock
          ? 'Manual date block removed. Dates unblocked on public calendar.'
          : `Deleted booking for ${booking.guestName}.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to delete entry.'));
    } finally {
      setBusyId(null);
    }
  };

  // Occupied nights (Pending/Confirmed bookings + active manual blocks) for the chosen cabana
  const selectedCabanaBlockedDates = useMemo(() => {
    if (!blockCabanaId) return [];
    const occupied = new Set<string>();

    bookings.forEach((b) => {
      if (b.status === 'Cancelled') return;
      if (getCabanaIdStr(b) !== blockCabanaId) return;
      expandRangeToIsoNights(b.checkIn, b.checkOut).forEach((iso) => {
        occupied.add(iso);
      });
    });

    return Array.from(occupied).sort();
  }, [bookings, blockCabanaId]);

  const minBlockCheckOut = useMemo(
    () => (blockCheckIn ? addOneDayIso(blockCheckIn) : todayStr),
    [blockCheckIn, todayStr]
  );

  const handleBlockCabanaChange = (nextCabanaId: string) => {
    setBlockCabanaId(nextCabanaId);
    setBlockError(null);
    setActiveCalendar(null);

    if (!blockCheckIn && !blockCheckOut) return;

    const nextOccupied = new Set<string>();
    bookings.forEach((b) => {
      if (b.status === 'Cancelled') return;
      if (getCabanaIdStr(b) !== nextCabanaId) return;
      expandRangeToIsoNights(b.checkIn, b.checkOut).forEach((iso) => {
        nextOccupied.add(iso);
      });
    });

    const nextOccupiedArr = Array.from(nextOccupied);
    const checkInBlocked = Boolean(blockCheckIn && nextOccupied.has(blockCheckIn));
    const rangeBlocked = Boolean(
      blockCheckIn &&
        blockCheckOut &&
        rangeHasBlockedNight(blockCheckIn, blockCheckOut, nextOccupiedArr)
    );

    if (checkInBlocked) {
      setBlockCheckIn('');
      setBlockCheckOut('');
    } else if (rangeBlocked) {
      setBlockCheckOut('');
    }
  };

  const handleBlockCheckInChange = (nextCheckIn: string) => {
    setBlockCheckIn(nextCheckIn);
    setBlockError(null);

    const nextDayIso = addOneDayIso(nextCheckIn);
    const needsCheckoutReset =
      !blockCheckOut ||
      blockCheckOut <= nextCheckIn ||
      rangeHasBlockedNight(
        nextCheckIn,
        blockCheckOut,
        selectedCabanaBlockedDates
      );

    if (needsCheckoutReset && nextDayIso) {
      setBlockCheckOut(nextDayIso);
    }

    setActiveCalendar('checkOut');
  };

  const handleBlockCheckOutChange = (nextCheckOut: string) => {
    setBlockCheckOut(nextCheckOut);
    setBlockError(null);
    setActiveCalendar(null);
  };

  const handleCreateBlock = async (e: FormEvent) => {
    e.preventDefault();
    setBlockError(null);
    setActiveCalendar(null);

    if (!blockCabanaId) {
      setBlockError('Please select a cabana.');
      return;
    }
    if (!blockCheckIn || !blockCheckOut) {
      setBlockError('Please select both Check-in and Check-out dates.');
      return;
    }
    if (calculateNights(blockCheckIn, blockCheckOut) < 1) {
      setBlockError('Check-out date must be after Check-in date.');
      return;
    }
    if (
      rangeHasBlockedNight(
        blockCheckIn,
        blockCheckOut,
        selectedCabanaBlockedDates
      )
    ) {
      setBlockError(
        'Selected dates overlap with an existing reservation or manual block for this cabana.'
      );
      return;
    }

    setIsBlocking(true);
    try {
      const created = await createManualDateBlock({
        cabanaId: blockCabanaId,
        checkIn: blockCheckIn,
        checkOut: blockCheckOut,
        guestName: blockSource,
        source: blockSource,
        notes: blockNotes.trim(),
      });
      setBookings((prev) => [created, ...prev]);
      setBlockCheckIn('');
      setBlockCheckOut('');
      setBlockNotes('');
      showToast(
        `Blocked ${blockCheckIn} → ${blockCheckOut} (${blockSource}). Public availability updated.`
      );
    } catch (err) {
      setBlockError(
        extractApiErrorMessage(
          err,
          'Could not block these dates. They may overlap with an existing booking.'
        )
      );
    } finally {
      setIsBlocking(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header */}
      <div className="sticky top-[65px] z-20 -mx-5 -mt-5 border-b border-[#E5DFD5]/80 bg-[#FAF8F5]/95 px-5 pb-4 pt-5 backdrop-blur-sm sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-5 sm:pt-6 lg:top-0 lg:-mx-10 lg:-mt-10 lg:px-10 lg:pb-5 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow-label">Reservations & Availability</span>
            <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
              Bookings & Calendar
            </h1>
            <p className="mt-1 text-sm text-charcoal-muted">
              Approve guest inquiries or block external Airbnb / Booking.com dates
              to prevent double bookings.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="btn-outline py-2 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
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

      {/* Manual Date Blocker Widget */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateBlock}
          className="rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm lg:col-span-7"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-gold-light">
              <CalendarOff className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-medium text-forest">
                Manual Date Blocker
              </h2>
              <p className="text-xs text-charcoal-muted">
                Block dates for Airbnb, Booking.com, walk-in stays, or private
                owner holds.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            <LuxurySelect
              id="block-cabana-select"
              label="Cabana *"
              labelClassName="block text-[11px] font-semibold uppercase tracking-wider text-forest/80"
              variant="field"
              value={blockCabanaId}
              options={cabanaSelectOptions}
              onChange={handleBlockCabanaChange}
            />

            <LuxurySelect
              id="block-source-select"
              label="Channel / Reason"
              labelClassName="block text-[11px] font-semibold uppercase tracking-wider text-forest/80"
              variant="field"
              value={blockSource}
              options={BLOCK_SOURCE_OPTIONS}
              onChange={setBlockSource}
            />

            <LuxuryDatePicker
              id="block-checkin-picker"
              label="Block From (Check-in) *"
              value={blockCheckIn}
              onChange={handleBlockCheckInChange}
              placeholder="Select check-in date"
              minDate={todayStr}
              disabledDates={selectedCabanaBlockedDates}
              rangeStart={blockCheckIn}
              rangeEnd={blockCheckOut}
              mode="checkIn"
              isOpen={activeCalendar === 'checkIn'}
              onOpenChange={(open) =>
                setActiveCalendar((prev) =>
                  open ? 'checkIn' : prev === 'checkIn' ? null : prev
                )
              }
              isLoadingDates={isLoading}
              error={Boolean(blockError && !blockCheckIn)}
              variant="modal"
              showLegend
              openOnHover
            />

            <LuxuryDatePicker
              id="block-checkout-picker"
              label="Block Until (Check-out) *"
              value={blockCheckOut}
              onChange={handleBlockCheckOutChange}
              placeholder="Select check-out date"
              minDate={minBlockCheckOut}
              disabledDates={selectedCabanaBlockedDates}
              rangeStart={blockCheckIn}
              rangeEnd={blockCheckOut}
              mode="checkOut"
              isOpen={activeCalendar === 'checkOut'}
              onOpenChange={(open) =>
                setActiveCalendar((prev) =>
                  open ? 'checkOut' : prev === 'checkOut' ? null : prev
                )
              }
              isLoadingDates={isLoading}
              error={Boolean(blockError && !blockCheckOut)}
              variant="modal"
              showLegend
              openOnHover
            />

            <label className="block sm:col-span-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-forest/80">
                Notes (Optional)
              </span>
              <input
                type="text"
                value={blockNotes}
                onChange={(e) => setBlockNotes(e.target.value)}
                placeholder="e.g., Airbnb guest John D. — confirmation #HM4821"
                className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          {blockError && (
            <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{blockError}</span>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={isBlocking || cabanas.length === 0}
              className="btn-primary py-2.5 text-xs sm:text-sm disabled:opacity-60"
            >
              {isBlocking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4 text-gold-light" />
              )}
              {isBlocking ? 'Blocking Dates...' : 'Block Selected Dates'}
            </button>
          </div>
        </form>

        {/* Active Manual Blocks Quick Unblock Panel */}
        <div className="flex flex-col rounded-3xl border border-forest/12 bg-white p-6 shadow-luxury-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-medium text-forest">
                Active Date Blocks
              </h2>
              <p className="text-xs text-charcoal-muted">
                Unblock any manual hold to reopen dates instantly.
              </p>
            </div>
            <span className="rounded-full bg-forest/10 px-2.5 py-1 text-xs font-semibold text-forest">
              {activeManualBlocks.length}
            </span>
          </div>

          <div className="mt-4 max-h-72 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {activeManualBlocks.length === 0 ? (
              <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-2xl border border-dashed border-forest/15 px-4 text-center">
                <Unlock className="h-7 w-7 text-forest/35" />
                <p className="mt-2 text-xs font-medium text-forest">
                  No manual blocks active
                </p>
                <p className="mt-0.5 text-[11px] text-charcoal-muted">
                  Blocked external dates will appear here for one-click
                  unblocking.
                </p>
              </div>
            ) : (
              activeManualBlocks.map((block) => {
                const start = formatShortDate(block.checkIn);
                const end = formatShortDate(block.checkOut);
                const nights = calculateNights(start, end);
                const isDeleting = busyId === block._id;

                return (
                  <div
                    key={block._id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-forest/10 bg-cream p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-forest">
                        {getCabanaName(block)}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-terracotta-700">
                        {start} → {end} ({nights}N)
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-charcoal-muted">
                        {block.guestName}
                        {block.notes ? ` · ${block.notes}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleDelete(block)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                      Unblock
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Filterable Bookings Table */}
      <div className="overflow-hidden rounded-3xl border border-forest/12 bg-white shadow-luxury-sm">
        {/* Filter Bar */}
        <div className="space-y-4 border-b border-forest/10 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            {FILTER_TABS.map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-forest text-cream shadow-sm'
                      : 'border border-forest/12 bg-cream text-forest/75 hover:bg-cream-soft hover:text-forest'
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active
                        ? 'bg-white/20 text-gold-light'
                        : 'bg-white text-forest/70'
                    }`}
                  >
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by guest name, email, phone, cabana, or ref (#JL-...)"
                className="w-full rounded-xl border border-forest/15 bg-cream py-2 pl-10 pr-3.5 text-xs text-forest focus:border-terracotta focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            <div className="w-full sm:w-56">
              <LuxurySelect
                id="bookings-cabana-filter"
                placeholder="All Cabanas"
                variant="field"
                value={cabanaFilter}
                options={cabanaFilterOptions}
                onChange={setCabanaFilter}
              />
            </div>
          </div>
        </div>

        {/* Table Content */}
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-serif text-2xl text-forest">
              No matching bookings found
            </p>
            <p className="mt-1 text-xs text-charcoal-muted">
              Try switching status tabs or clearing your search filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-forest/10 bg-cream text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                <tr>
                  <th className="px-5 py-3.5">Ref & Guest</th>
                  <th className="px-4 py-3.5">Cabana & Dates</th>
                  <th className="px-4 py-3.5">Add-ons & Notes</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-4 py-3.5">Payment</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {filteredBookings.map((booking) => {
                  const checkIn = formatShortDate(booking.checkIn);
                  const checkOut = formatShortDate(booking.checkOut);
                  const nights = calculateNights(checkIn, checkOut);
                  const refId =
                    booking.bookingReference ||
                    `SC-${booking._id.slice(-6).toUpperCase()}`;
                  const busy = busyId === booking._id;

                  return (
                    <tr
                      key={booking._id}
                      className="align-top transition-colors hover:bg-cream/60"
                    >
                      {/* Ref & Guest */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-terracotta-700">
                            {refId}
                          </span>
                          {booking.isManualBlock && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2 py-0.5 text-[10px] font-semibold text-forest">
                              <Lock className="h-2.5 w-2.5" />
                              Manual Block
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-semibold text-forest">
                          {booking.guestName}
                        </p>
                        {!booking.isManualBlock && (
                          <div className="mt-0.5 space-y-0.5 text-xs text-charcoal-muted">
                            <p>{booking.guestEmail}</p>
                            <p>{booking.guestPhone}</p>
                          </div>
                        )}
                      </td>

                      {/* Cabana & Dates */}
                      <td className="px-4 py-4">
                        <p className="font-medium text-forest">
                          {getCabanaName(booking)}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-terracotta-700">
                          {checkIn} → {checkOut} ({nights}N)
                        </p>
                        {!booking.isManualBlock && (
                          <>
                            <p className="mt-0.5 text-xs text-charcoal-muted">
                              {booking.adults} Adults
                              {booking.children > 0
                                ? `, ${booking.children} Children`
                                : ''}
                            </p>
                            <div className="mt-1.5 space-y-1 text-[11px]">
                              <div className="flex items-start gap-1.5 text-charcoal-muted">
                                <Clock className="mt-0.5 h-3 w-3 shrink-0 text-terracotta" />
                                <span
                                  className={
                                    booking.checkInTime?.startsWith(
                                      'Before 11:00 AM'
                                    ) ||
                                    booking.checkInTime?.includes('Early') ||
                                    booking.checkInTime?.includes(
                                      '11:00 AM – 1:00 PM'
                                    )
                                      ? 'font-semibold text-terracotta-700'
                                      : ''
                                  }
                                >
                                  In:{' '}
                                  {booking.checkInTime ||
                                    '2:00 PM (Standard Check-in)'}
                                </span>
                              </div>
                              <div className="flex items-start gap-1.5 text-charcoal-muted">
                                <Clock className="mt-0.5 h-3 w-3 shrink-0 text-forest/60" />
                                <span
                                  className={
                                    booking.checkOutTime?.startsWith(
                                      'After 2:00 PM'
                                    ) ||
                                    booking.checkOutTime?.includes('Late') ||
                                    booking.checkOutTime?.includes(
                                      '12:00 PM – 2:00 PM'
                                    )
                                      ? 'font-semibold text-terracotta-700'
                                      : ''
                                  }
                                >
                                  Out:{' '}
                                  {booking.checkOutTime ||
                                    '11:00 AM (Standard Check-out)'}
                                </span>
                              </div>
                            </div>
                          </>
                        )}
                      </td>

                      {/* Add-ons & Notes */}
                      <td className="max-w-xs px-4 py-4">
                        {booking.addOns && booking.addOns.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {booking.addOns.map((a) => (
                              <span
                                key={a.name}
                                className="rounded-full bg-cream-soft px-2 py-0.5 text-[10px] font-medium text-forest"
                              >
                                {a.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-charcoal-muted">
                            No add-ons
                          </span>
                        )}
                        {booking.notes && (
                          <p className="mt-1.5 line-clamp-2 text-[11px] italic text-charcoal-muted">
                            “{booking.notes}”
                          </p>
                        )}
                      </td>

                      {/* Total */}
                      <td className="px-4 py-4">
                        {booking.isManualBlock ? (
                          <span className="text-xs text-charcoal-muted">—</span>
                        ) : (
                          <>
                            <p className="font-semibold text-forest">
                              ${booking.totalUSD.toLocaleString()}
                            </p>
                            <p className="text-xs text-charcoal-muted">
                              Rs. {Math.round(booking.totalLKR).toLocaleString()}
                            </p>
                          </>
                        )}
                      </td>

                      {/* Payment Status Badge */}
                      <td className="px-4 py-4">
                        {booking.isManualBlock ? (
                          <span className="text-xs text-charcoal-muted">—</span>
                        ) : booking.paymentStatus === 'paid' ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <CreditCard className="h-3 w-3 shrink-0 text-emerald-600" />
                              Paid
                            </span>
                            {(booking.cardBrand || booking.cardLast4) && (
                              <p className="text-[11px] text-charcoal-muted">
                                {booking.cardBrand || 'Card'}{' '}
                                {booking.cardLast4
                                  ? `•••• ${booking.cardLast4}`
                                  : ''}
                              </p>
                            )}
                            {booking.transactionId && (
                              <p className="font-mono text-[10px] text-charcoal-muted">
                                {booking.transactionId}
                              </p>
                            )}
                          </div>
                        ) : booking.paymentMethod === 'BANK_TRANSFER' ||
                          booking.paymentStatus ===
                            'SLIP_UPLOADED_PENDING_VERIFICATION' ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                              <Landmark className="h-3 w-3 shrink-0 text-sky-600" />
                              Bank Transfer
                            </span>
                            <p className="text-[10px] font-medium text-amber-800">
                              {booking.paymentStatus ===
                              'SLIP_UPLOADED_PENDING_VERIFICATION'
                                ? 'Slip Uploaded · Pending Verification'
                                : booking.paymentStatus ===
                                    'PENDING_CONFIRMATION'
                                  ? 'Pending Confirmation'
                                  : booking.paymentStatus || 'Pending'}
                            </p>
                            {booking.paymentSlipUrl && (
                              <a
                                href={resolveMediaUrl(booking.paymentSlipUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-terracotta-700 underline-offset-2 hover:underline"
                              >
                                View Payment Slip
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              <Banknote className="h-3 w-3 shrink-0 text-amber-600" />
                              Pay at Property
                            </span>
                            <p className="text-[10px] text-charcoal-muted">
                              {booking.paymentStatus === 'PENDING_CONFIRMATION'
                                ? 'Pending Confirmation'
                                : booking.paymentStatus || 'Pending'}
                            </p>
                          </div>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            booking.status === 'Confirmed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : booking.status === 'Pending'
                                ? 'bg-terracotta-100 text-terracotta-800'
                                : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {booking.isManualBlock ? 'Blocked' : booking.status}
                        </span>
                      </td>

                      {/* Row Actions */}
                      <td className="px-5 py-4 text-right">
                        {booking.paymentStatus === 'paid' ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={
                                receiptExportBooking?._id === booking._id
                              }
                              onClick={() => setReceiptExportBooking(booking)}
                              title="Download Official Payment Receipt (PDF)"
                              className="inline-flex items-center gap-1 rounded-full border border-forest/20 bg-white px-3 py-1.5 text-[11px] font-semibold text-forest transition-colors hover:border-[#C88A55] hover:bg-cream disabled:opacity-50"
                            >
                              {receiptExportBooking?._id === booking._id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Download className="h-3 w-3 text-terracotta-600" />
                              )}
                              Receipt PDF
                            </button>
                            <span
                              title="Verified paid reservations are locked for financial audit protection"
                              className="inline-flex cursor-help select-none items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-forest/85 shadow-sm"
                            >
                              <Lock className="h-3 w-3 shrink-0 text-emerald-700" />
                              <span>Verified &bull; Paid</span>
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {!booking.isManualBlock &&
                              booking.paymentStatus ===
                                'SLIP_UPLOADED_PENDING_VERIFICATION' &&
                              booking.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleApprove(booking, {
                                      markAsPaid: true,
                                    })
                                  }
                                  title="Verify bank transfer slip & mark as Paid"
                                  className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1.5 text-[11px] font-semibold text-cream hover:bg-forest-800 disabled:opacity-50"
                                >
                                  <ShieldCheck className="h-3 w-3 text-gold-light" />
                                  Verify &amp; Mark Paid
                                </button>
                              )}

                            {!booking.isManualBlock &&
                              booking.status === 'Pending' &&
                              booking.paymentStatus !==
                                'SLIP_UPLOADED_PENDING_VERIFICATION' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleApprove(booking)}
                                  title="Approve booking"
                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  <Check className="h-3 w-3" />
                                  Approve
                                </button>
                              )}

                            {!booking.isManualBlock &&
                              booking.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleReject(booking)}
                                  title="Cancel / Reject booking"
                                  className="inline-flex items-center gap-1 rounded-full border border-terracotta/35 bg-terracotta-50 px-3 py-1.5 text-[11px] font-semibold text-terracotta-800 hover:bg-terracotta-100 disabled:opacity-50"
                                >
                                  {booking.status === 'Pending' ? (
                                    <>
                                      <X className="h-3 w-3" />
                                      Reject
                                    </>
                                  ) : (
                                    <>
                                      <Ban className="h-3 w-3" />
                                      Cancel
                                    </>
                                  )}
                                </button>
                              )}

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(booking)}
                              title={
                                booking.isManualBlock
                                  ? 'Unblock & remove'
                                  : 'Delete booking'
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Off-screen Official Payment Receipt Template for Admin PDF Export */}
      {receiptExportBooking && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -left-[99999px] top-0 opacity-100"
        >
          <BookingDocumentTemplate
            ref={adminReceiptRef}
            booking={receiptExportBooking}
            variant="official_receipt"
          />
        </div>
      )}
    </div>
  );
}
