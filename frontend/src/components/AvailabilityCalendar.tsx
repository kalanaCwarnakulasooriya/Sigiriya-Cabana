import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, RotateCcw } from 'lucide-react';
import { calculateNights, formatInputDate } from '@/utils/resortHelpers';

interface AvailabilityCalendarProps {
  checkIn: string;
  checkOut: string;
  blockedDates: string[];
  isLoading?: boolean;
  onChange: (next: { checkIn: string; checkOut: string }) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const toIsoDate = (year: number, monthIndex: number, day: number): string => {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const rangeHasBlockedNight = (
  checkIn: string,
  checkOut: string,
  blockedDates: string[]
): boolean => {
  const nights = calculateNights(checkIn, checkOut);
  if (nights < 1 || blockedDates.length === 0) return false;

  const blockedSet = new Set(blockedDates);
  const start = new Date(`${checkIn}T00:00:00Z`);

  for (let i = 0; i < nights; i++) {
    const nightDate = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    if (blockedSet.has(nightDate.toISOString().slice(0, 10))) {
      return true;
    }
  }
  return false;
};

export function AvailabilityCalendar({
  checkIn,
  checkOut,
  blockedDates,
  isLoading = false,
  onChange,
}: AvailabilityCalendarProps) {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatInputDate(today), [today]);

  // Open on the checkIn month if valid, otherwise current month
  const [viewYear, setViewYear] = useState<number>(() => {
    if (checkIn) {
      const parsed = new Date(`${checkIn}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) return parsed.getFullYear();
    }
    return today.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (checkIn) {
      const parsed = new Date(`${checkIn}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) return parsed.getMonth();
    }
    return today.getMonth();
  });

  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const blockedSet = useMemo(() => new Set(blockedDates), [blockedDates]);
  const sortedBlocked = useMemo(
    () => [...blockedDates].sort(),
    [blockedDates]
  );

  const isSelectingCheckOut = Boolean(checkIn && !checkOut);

  // Earliest occupied night strictly after checkIn (allowed as a check-out morning, nothing after it)
  const firstBlockedAfterCheckIn = useMemo(() => {
    if (!isSelectingCheckOut || !checkIn) return null;
    return sortedBlocked.find((d) => d > checkIn) ?? null;
  }, [isSelectingCheckOut, checkIn, sortedBlocked]);

  const canGoPrevMonth =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const isDateDisabled = (iso: string): boolean => {
    if (iso < todayStr) return true;

    if (isSelectingCheckOut) {
      // Allow clicking an earlier available date to restart check-in
      if (iso < checkIn) {
        return blockedSet.has(iso);
      }
      if (iso === checkIn) return true;
      // Cannot span past an already-booked night
      if (firstBlockedAfterCheckIn && iso > firstBlockedAfterCheckIn) {
        return true;
      }
      // Morning check-out ON firstBlockedAfterCheckIn is valid (no overlapping night)
      return false;
    }

    return blockedSet.has(iso);
  };

  const handleDayClick = (iso: string) => {
    if (isDateDisabled(iso)) return;

    // Starting a brand new range
    if (!checkIn || (checkIn && checkOut)) {
      onChange({ checkIn: iso, checkOut: '' });
      return;
    }

    // Picking check-out: if user clicks before checkIn, restart check-in
    if (iso < checkIn) {
      onChange({ checkIn: iso, checkOut: '' });
      return;
    }

    // Confirm check-out (strictly after check-in, verified non-overlapping)
    if (iso > checkIn) {
      onChange({ checkIn, checkOut: iso });
      setHoveredDate(null);
    }
  };

  const previewEnd =
    isSelectingCheckOut &&
    hoveredDate &&
    hoveredDate > checkIn &&
    (!firstBlockedAfterCheckIn || hoveredDate <= firstBlockedAfterCheckIn)
      ? hoveredDate
      : checkOut;

  const nights = calculateNights(checkIn, checkOut);

  return (
    <div className="rounded-2xl border border-forest/12 bg-white p-4 shadow-luxury-sm">
      {/* Selected Range Readout Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-forest/10 pb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div
            className={`rounded-xl border px-3 py-1.5 ${
              !checkIn
                ? 'border-terracotta bg-terracotta-50 text-forest'
                : 'border-forest/15 bg-cream text-forest'
            }`}
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
              Check-in
            </span>
            <span className="font-semibold">{checkIn || 'Select date'}</span>
          </div>

          <span className="text-charcoal-muted">→</span>

          <div
            className={`rounded-xl border px-3 py-1.5 ${
              isSelectingCheckOut
                ? 'border-terracotta bg-terracotta-50 text-forest'
                : 'border-forest/15 bg-cream text-forest'
            }`}
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
              Check-out
            </span>
            <span className="font-semibold">
              {checkOut || (checkIn ? 'Select check-out' : 'Select date')}
            </span>
          </div>

          {nights > 0 && (
            <span className="rounded-full bg-forest/10 px-2.5 py-1 text-[11px] font-semibold text-forest">
              {nights} {nights === 1 ? 'night' : 'nights'}
            </span>
          )}
        </div>

        {(checkIn || checkOut) && (
          <button
            type="button"
            onClick={() => onChange({ checkIn: '', checkOut: '' })}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-terracotta-700 hover:bg-terracotta-50"
          >
            <RotateCcw className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {/* Month Navigation */}
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={!canGoPrevMonth}
          aria-label="Previous month"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-forest/15 text-forest transition-colors hover:bg-cream-soft disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <span className="font-serif text-lg font-semibold text-forest">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          {isLoading && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta" />
          )}
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Next month"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-forest/15 text-forest transition-colors hover:bg-cream-soft"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div
        className="mt-1 grid grid-cols-7 gap-1"
        onMouseLeave={() => setHoveredDate(null)}
      >
        {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
          <div key={`empty-${idx}`} />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const iso = toIsoDate(viewYear, viewMonth, day);
          const isPast = iso < todayStr;
          const isBlocked = blockedSet.has(iso);
          const disabled = isDateDisabled(iso);
          const isCheckIn = iso === checkIn;
          const isCheckOut = iso === checkOut;
          const isInRange = Boolean(
            checkIn && previewEnd && iso > checkIn && iso < previewEnd
          );
          const isCheckOutOnlyMorning =
            isSelectingCheckOut &&
            firstBlockedAfterCheckIn === iso &&
            !disabled;

          let cellClass =
            'bg-transparent text-forest hover:bg-terracotta-100/80 hover:text-forest';

          if (isCheckIn || isCheckOut) {
            cellClass = 'bg-forest text-cream font-semibold shadow-sm';
          } else if (isInRange) {
            cellClass = 'bg-terracotta-100 text-forest font-medium';
          } else if (isPast) {
            cellClass = 'text-charcoal-muted/35 cursor-not-allowed';
          } else if (isCheckOutOnlyMorning) {
            cellClass =
              'border border-dashed border-terracotta bg-terracotta-50 text-forest hover:bg-terracotta-100';
          } else if (isBlocked) {
            cellClass =
              'bg-rose-50 text-rose-400 line-through decoration-rose-400/80 cursor-not-allowed';
          } else if (disabled) {
            cellClass = 'text-charcoal-muted/35 cursor-not-allowed';
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => handleDayClick(iso)}
              onMouseEnter={() => {
                if (!disabled) setHoveredDate(iso);
              }}
              title={
                isPast
                  ? 'Past date'
                  : isCheckOutOnlyMorning
                    ? 'Available for morning check-out'
                    : isBlocked
                      ? 'Unavailable / Booked'
                      : iso
              }
              className={`relative flex h-9 w-full items-center justify-center rounded-xl text-xs transition-colors ${cellClass}`}
            >
              <span>{day}</span>
              {iso === todayStr && !isCheckIn && !isCheckOut && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-terracotta" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-forest/10 pt-3 text-[11px] text-charcoal-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-forest" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-200 ring-1 ring-rose-300" />
            Unavailable / Booked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-forest/20 bg-white" />
            Available
          </span>
        </div>
        {isSelectingCheckOut && (
          <span className="font-medium text-terracotta-700">
            Select check-out date
          </span>
        )}
      </div>
    </div>
  );
}
