import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Home,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { fetchCabanas } from '@/api/endpoints';
import {
  approveBooking,
  fetchAllBookings,
  rejectBooking,
} from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useCurrency } from '@/context/CurrencyContext';
import { calculateNights } from '@/utils/resortHelpers';
import type { Booking, Cabana } from '@/types';

const formatUsd = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);

const formatLkr = (amount: number) =>
  `Rs. ${new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount))}`;

const formatShortDate = (iso: string) => (iso ? iso.slice(0, 10) : '');

const getCabanaLabel = (booking: Booking): string => {
  if (booking.cabanaId && typeof booking.cabanaId === 'object') {
    return booking.cabanaId.name;
  }
  return 'Cabana';
};

export function AdminDashboardPage() {
  const { convertUsdToLkr } = useCurrency();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [cabanas, setCabanas] = useState<Cabana[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Failed to load dashboard overview.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const stats = useMemo(() => {
    const guestBookings = bookings.filter((b) => !b.isManualBlock);
    const manualBlocks = bookings.filter((b) => b.isManualBlock);
    const pendingBookings = guestBookings.filter((b) => b.status === 'Pending');
    const confirmedBookings = guestBookings.filter(
      (b) => b.status === 'Confirmed'
    );

    const revenueUSD = confirmedBookings.reduce(
      (sum, b) => sum + (b.totalUSD || 0),
      0
    );
    const revenueLKR = confirmedBookings.reduce(
      (sum, b) => sum + (b.totalLKR || 0),
      0
    );

    const activeCabanas = cabanas.filter(
      (c) => c.status === 'Available'
    ).length;

    return {
      totalGuestBookings: guestBookings.length,
      manualBlocksCount: manualBlocks.length,
      pendingBookings,
      confirmedCount: confirmedBookings.length,
      activeCabanas,
      totalCabanas: cabanas.length,
      revenueUSD,
      revenueLKR,
    };
  }, [bookings, cabanas]);

  const handleApprove = async (booking: Booking) => {
    setActionLoadingId(booking._id);
    setError(null);
    try {
      const updated = await approveBooking(booking._id);
      setBookings((prev) =>
        prev.map((b) => (b._id === updated._id ? updated : b))
      );
      showToast(`Approved reservation for ${booking.guestName}.`);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Could not approve this reservation.')
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (booking: Booking) => {
    setActionLoadingId(booking._id);
    setError(null);
    try {
      const updated = await rejectBooking(booking._id);
      setBookings((prev) =>
        prev.map((b) => (b._id === updated._id ? updated : b))
      );
      showToast(`Rejected reservation for ${booking.guestName}. Dates released.`);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Could not reject this reservation.')
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="sticky top-[65px] z-20 -mx-5 -mt-5 border-b border-[#E5DFD5]/80 bg-[#FAF8F5]/95 px-5 pb-4 pt-5 backdrop-blur-sm sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-5 sm:pt-6 lg:top-0 lg:-mx-10 lg:-mt-10 lg:px-10 lg:pb-5 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow-label">Property Overview</span>
            <h1 className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl">
              Dashboard
            </h1>
            <p className="mt-1 text-sm text-charcoal-muted">
              Live snapshot of Jungle Life — your 3-cabana sanctuary in Sigiriya.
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

      {/* Feedback Banners */}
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

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Total Bookings */}
        <div className="rounded-2xl border border-forest/10 bg-white p-5 shadow-luxury-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
              Total Bookings
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest/10 text-forest">
              <CalendarDays className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-4xl font-semibold text-forest">
            {isLoading ? '—' : stats.totalGuestBookings}
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">
            {stats.confirmedCount} confirmed &middot; {stats.manualBlocksCount}{' '}
            date blocks
          </p>
        </div>

        {/* Pending Requests */}
        <div
          className={`rounded-2xl border p-5 shadow-luxury-sm ${
            stats.pendingBookings.length > 0
              ? 'border-terracotta/40 bg-terracotta-50/70'
              : 'border-forest/10 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
              Pending Requests
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta/20 text-terracotta-700">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-4xl font-semibold text-forest">
            {isLoading ? '—' : stats.pendingBookings.length}
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">
            {stats.pendingBookings.length > 0
              ? 'Awaiting host approval'
              : 'All caught up'}
          </p>
        </div>

        {/* Active Cabanas */}
        <div className="rounded-2xl border border-forest/10 bg-white p-5 shadow-luxury-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
              Active Cabanas
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Home className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-4xl font-semibold text-forest">
            {isLoading ? '—' : `${stats.activeCabanas} / ${stats.totalCabanas}`}
          </p>
          <Link
            to="/admin/cabanas"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-terracotta-700 hover:text-forest"
          >
            Manage cabana statuses
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Confirmed Revenue (USD & LKR) */}
        <div className="rounded-2xl border border-gold/35 bg-forest p-5 text-cream shadow-luxury-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold-light">
              Confirmed Revenue
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-gold-light">
              <DollarSign className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-cream sm:text-4xl">
            {isLoading ? '—' : formatUsd(stats.revenueUSD)}
          </p>
          <p className="mt-1 text-xs font-medium text-gold-light">
            {isLoading ? '' : formatLkr(convertUsdToLkr(stats.revenueUSD))}
          </p>
        </div>
      </div>

      {/* Quick-Action Pending Inquiries Table */}
      <div className="overflow-hidden rounded-3xl border border-forest/10 bg-white shadow-luxury-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest/10 px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-forest">
              Pending Booking Inquiries
            </h2>
            <p className="text-xs text-charcoal-muted">
              Review and approve or reject incoming guest requests in one click.
            </p>
          </div>
          <Link
            to="/admin/bookings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-terracotta-700 hover:text-forest"
          >
            View All Bookings & Calendar
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 className="h-6 w-6 animate-spin text-terracotta" />
          </div>
        ) : stats.pendingBookings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500/80" />
            <p className="mt-3 font-serif text-xl text-forest">
              No Pending Inquiries Right Now
            </p>
            <p className="mt-1 text-xs text-charcoal-muted">
              New guest requests from the website will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-forest/10 bg-cream text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                <tr>
                  <th className="px-6 py-3.5">Guest</th>
                  <th className="px-4 py-3.5">Cabana</th>
                  <th className="px-4 py-3.5">Dates</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-6 py-3.5 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {stats.pendingBookings.slice(0, 8).map((booking) => {
                  const checkIn = formatShortDate(booking.checkIn);
                  const checkOut = formatShortDate(booking.checkOut);
                  const nights = calculateNights(checkIn, checkOut);
                  const busy = actionLoadingId === booking._id;

                  return (
                    <tr
                      key={booking._id}
                      className="transition-colors hover:bg-cream/60"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-forest">
                          {booking.guestName}
                        </p>
                        <p className="text-xs text-charcoal-muted">
                          {booking.guestEmail} &middot; {booking.guestPhone}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-forest">
                          {getCabanaLabel(booking)}
                        </p>
                        <p className="text-xs text-charcoal-muted">
                          {booking.adults} Adults
                          {booking.children > 0
                            ? `, ${booking.children} Children`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-forest">
                          {checkIn} → {checkOut}
                        </p>
                        <p className="text-xs text-charcoal-muted">
                          {nights} {nights === 1 ? 'night' : 'nights'}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-forest">
                          {formatUsd(booking.totalUSD)}
                        </p>
                        <p className="text-xs text-charcoal-muted">
                          {formatLkr(booking.totalLKR)}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleApprove(booking)}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            Approve
                          </button>
                          {booking.paymentStatus !== 'paid' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleReject(booking)}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Cabana Status Strip */}
      {cabanas.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {cabanas.map((cabana) => (
            <div
              key={cabana._id}
              className="flex items-center justify-between rounded-2xl border border-forest/10 bg-white px-5 py-4 shadow-luxury-sm"
            >
              <div className="min-w-0 pr-3">
                <p className="truncate font-serif text-lg font-medium text-forest">
                  {cabana.name}
                </p>
                <p className="text-xs text-charcoal-muted">
                  {formatUsd(cabana.priceUSD)} /{' '}
                  {formatLkr(convertUsdToLkr(cabana.priceUSD))}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${
                  cabana.status === 'Available'
                    ? 'bg-emerald-100 text-emerald-800'
                    : cabana.status === 'Coming Soon'
                      ? 'bg-terracotta-100 text-terracotta-800'
                      : 'bg-slate-200 text-slate-700'
                }`}
              >
                {cabana.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
