import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { calculateNights, formatInputDate } from '@/utils/resortHelpers';

export interface LuxuryDatePickerProps {
  label: string;
  value: string;
  onChange: (date: string) => void;
  placeholder?: string;
  minDate?: string;
  disabledDates?: string[];
  rangeStart?: string;
  rangeEnd?: string;
  mode?: 'checkIn' | 'checkOut';
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isLoadingDates?: boolean;
  error?: boolean;
  variant?: 'hero' | 'modal';
  showLegend?: boolean;
  openOnHover?: boolean;
  hoverCloseDelayMs?: number;
  className?: string;
  id?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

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
] as const;

const READABLE_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const parseLocalIsoDate = (iso: string): Date | null => {
  const match = ISO_DATE_REGEX.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
};

const toIsoDate = (year: number, monthIndex: number, day: number): string => {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const addDaysIso = (iso: string, days: number): string => {
  const parsed = parseLocalIsoDate(iso);
  if (!parsed) return iso;
  parsed.setDate(parsed.getDate() + days);
  return formatInputDate(parsed);
};

export const formatReadableDate = (iso: string): string => {
  if (!iso) return '';
  const parsed = parseLocalIsoDate(iso);
  if (!parsed) return iso;
  return READABLE_DATE_FORMATTER.format(parsed);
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

export const findEarliestAvailableRange = (
  startFromIso: string,
  blockedDates: string[],
  preferredNights = 2,
  maxSearchDays = 365
): { checkIn: string; checkOut: string } => {
  const blockedSet = new Set(blockedDates);
  const startBase = parseLocalIsoDate(startFromIso) ?? new Date();

  const tryFind = (
    nightsNeeded: number
  ): { checkIn: string; checkOut: string } | null => {
    for (let offset = 0; offset <= maxSearchDays; offset++) {
      const candidateStart = new Date(
        startBase.getFullYear(),
        startBase.getMonth(),
        startBase.getDate() + offset
      );
      let allOpen = true;
      for (let n = 0; n < nightsNeeded; n++) {
        const night = new Date(
          candidateStart.getFullYear(),
          candidateStart.getMonth(),
          candidateStart.getDate() + n
        );
        if (blockedSet.has(formatInputDate(night))) {
          allOpen = false;
          break;
        }
      }
      if (allOpen) {
        const candidateEnd = new Date(
          candidateStart.getFullYear(),
          candidateStart.getMonth(),
          candidateStart.getDate() + nightsNeeded
        );
        return {
          checkIn: formatInputDate(candidateStart),
          checkOut: formatInputDate(candidateEnd),
        };
      }
    }
    return null;
  };

  return (
    tryFind(preferredNights) ??
    (preferredNights > 1 ? tryFind(1) : null) ?? {
      checkIn: '',
      checkOut: '',
    }
  );
};

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function LuxuryDatePicker({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  minDate,
  disabledDates = [],
  rangeStart = '',
  rangeEnd = '',
  mode = 'checkIn',
  isOpen,
  onOpenChange,
  isLoadingDates = false,
  error = false,
  variant = 'hero',
  showLegend = false,
  openOnHover = false,
  hoverCloseDelayMs = 150,
  className = '',
  id,
}: LuxuryDatePickerProps) {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatInputDate(today), [today]);
  const effectiveMinDate = minDate || todayStr;

  const [internalOpen, setInternalOpen] = useState(false);
  const open = isOpen !== undefined ? isOpen : internalOpen;

  const closeTimerRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef<number>(0);
  const openedByHoverRef = useRef<boolean>(false);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => cancelCloseTimer(), [cancelCloseTimer]);

  const setOpen = useCallback(
    (next: boolean) => {
      cancelCloseTimer();
      if (isOpen === undefined) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [cancelCloseTimer, isOpen, onOpenChange]
  );

  const handlePointerEnterTrigger = (
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (!openOnHover || e.pointerType !== 'mouse') return;
    cancelCloseTimer();
    if (!open) {
      openedByHoverRef.current = true;
      openedByHoverAtRef.current = Date.now();
      setOpen(true);
    }
  };

  const handlePointerEnterPopover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!openOnHover || e.pointerType !== 'mouse') return;
    cancelCloseTimer();
  };

  const handlePointerLeave = (
    e: ReactPointerEvent<HTMLButtonElement | HTMLDivElement>
  ) => {
    if (!openOnHover || e.pointerType !== 'mouse') return;
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (isOpen === undefined) {
        setInternalOpen(false);
      }
      onOpenChange?.(false);
    }, hoverCloseDelayMs);
  };

  const handleTriggerClick = () => {
    cancelCloseTimer();
    if (open) {
      if (Date.now() - openedByHoverAtRef.current < 350) {
        return;
      }
      openedByHoverRef.current = false;
      setOpen(false);
    } else {
      openedByHoverRef.current = false;
      openedByHoverAtRef.current = 0;
      setOpen(true);
    }
  };

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const getInitialMonth = useCallback((): { year: number; month: number } => {
    const valueDate = value ? parseLocalIsoDate(value) : null;
    if (valueDate) {
      return { year: valueDate.getFullYear(), month: valueDate.getMonth() };
    }

    if (mode === 'checkOut' && rangeStart) {
      const nextDayIso = addDaysIso(rangeStart, 1);
      const nextDayDate = parseLocalIsoDate(nextDayIso);
      if (nextDayDate) {
        return {
          year: nextDayDate.getFullYear(),
          month: nextDayDate.getMonth(),
        };
      }
    }

    const minParsed = parseLocalIsoDate(effectiveMinDate);
    if (minParsed) {
      return { year: minParsed.getFullYear(), month: minParsed.getMonth() };
    }

    return { year: today.getFullYear(), month: today.getMonth() };
  }, [value, mode, rangeStart, effectiveMinDate, today]);

  const [viewYear, setViewYear] = useState<number>(() => getInitialMonth().year);
  const [viewMonth, setViewMonth] = useState<number>(
    () => getInitialMonth().month
  );

  const wasOpenRef = useRef(false);

  // Sync displayed month & focus trigger smoothly when transitioning closed -> open (skip focus on pure hover)
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const target = getInitialMonth();
      setViewYear(target.year);
      setViewMonth(target.month);
      if (!openedByHoverRef.current) {
        triggerRef.current?.focus({ preventScroll: true });
      }
    } else if (!open && wasOpenRef.current) {
      setHoveredDate(null);
      openedByHoverRef.current = false;
    }
    wasOpenRef.current = open;
  }, [open, getInitialMonth]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 12;
    const gap = 8;
    const width = Math.min(336, viewportWidth - margin * 2);
    const measuredHeight = popoverRef.current?.offsetHeight || 396;

    // Horizontal positioning: center on narrow mobile screens, align to trigger on desktop
    let left: number;
    if (viewportWidth < 640) {
      left = Math.max(margin, Math.round((viewportWidth - width) / 2));
    } else {
      left = rect.left;
      if (left + width > viewportWidth - margin) {
        left = Math.max(margin, rect.right - width);
      }
      if (left + width > viewportWidth - margin) {
        left = Math.max(margin, viewportWidth - width - margin);
      }
      if (left < margin) {
        left = margin;
      }
    }

    const spaceBelow = viewportHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    let placement: 'bottom' | 'top' = 'bottom';
    let top = rect.bottom + gap;
    let maxHeight = Math.max(260, spaceBelow - gap);

    if (spaceBelow < measuredHeight && spaceAbove > spaceBelow) {
      placement = 'top';
      maxHeight = Math.max(260, spaceAbove - gap);
      const effectiveHeight = Math.min(measuredHeight, maxHeight);
      top = Math.max(margin, rect.top - effectiveHeight - gap);
    } else if (top + measuredHeight > viewportHeight - margin) {
      top = Math.max(margin, viewportHeight - measuredHeight - margin);
    }

    setCoords({ top, left, width, maxHeight, placement });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);

    window.addEventListener('resize', updatePosition, { passive: true });
    window.addEventListener('scroll', updatePosition, {
      capture: true,
      passive: true,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition, viewMonth, viewYear]);

  // Close on outside click or Escape (capturing Escape so an open popover doesn't close a parent modal)
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, {
      passive: true,
    });
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, setOpen]);

  const disabledSet = useMemo(() => new Set(disabledDates), [disabledDates]);
  const sortedDisabled = useMemo(
    () => [...disabledDates].sort(),
    [disabledDates]
  );

  // Earliest booked night strictly after rangeStart (allowed as a morning check-out, nothing after it)
  const firstBlockedAfterCheckIn = useMemo(() => {
    if (mode !== 'checkOut' || !rangeStart || sortedDisabled.length === 0) {
      return null;
    }
    return sortedDisabled.find((d) => d > rangeStart) ?? null;
  }, [mode, rangeStart, sortedDisabled]);

  const minMonthAnchor = useMemo(() => {
    const parsed = parseLocalIsoDate(todayStr);
    return parsed
      ? { year: parsed.getFullYear(), month: parsed.getMonth() }
      : { year: today.getFullYear(), month: today.getMonth() };
  }, [todayStr, today]);

  const canGoPrevMonth =
    viewYear > minMonthAnchor.year ||
    (viewYear === minMonthAnchor.year && viewMonth > minMonthAnchor.month);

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

  const isDateDisabled = useCallback(
    (iso: string): boolean => {
      if (iso < todayStr) return true;
      if (minDate && iso < minDate) return true;

      if (mode === 'checkOut' && rangeStart) {
        if (iso <= rangeStart) return true;
        if (firstBlockedAfterCheckIn) {
          if (iso > firstBlockedAfterCheckIn) return true;
          // Morning check-out ON firstBlockedAfterCheckIn is valid (no overlapping night)
          if (iso === firstBlockedAfterCheckIn) return false;
        }
        return disabledSet.has(iso);
      }

      return disabledSet.has(iso);
    },
    [todayStr, minDate, mode, rangeStart, firstBlockedAfterCheckIn, disabledSet]
  );

  const handleDaySelect = (iso: string) => {
    if (isDateDisabled(iso)) return;
    cancelCloseTimer();
    openedByHoverRef.current = false;
    onChange(iso);
    // Close self unless parent overrides open state (e.g. auto-advance)
    if (isOpen === undefined) {
      setInternalOpen(false);
    }
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // Compute effective range preview for smooth visual feedback
  const activeRangeStart = rangeStart || (mode === 'checkIn' ? value : '');
  const activeRangeEnd = useMemo(() => {
    if (
      mode === 'checkOut' &&
      activeRangeStart &&
      hoveredDate &&
      hoveredDate > activeRangeStart &&
      (!firstBlockedAfterCheckIn || hoveredDate <= firstBlockedAfterCheckIn) &&
      !isDateDisabled(hoveredDate)
    ) {
      return hoveredDate;
    }
    return rangeEnd || (mode === 'checkOut' ? value : '');
  }, [
    mode,
    activeRangeStart,
    hoveredDate,
    firstBlockedAfterCheckIn,
    isDateDisabled,
    rangeEnd,
    value,
  ]);

  const previewNights = calculateNights(activeRangeStart, activeRangeEnd);
  const formattedValue = value ? formatReadableDate(value) : '';

  const triggerStyles =
    variant === 'hero'
      ? `group flex w-full flex-col rounded-2xl bg-white px-4 py-3 text-left transition-all duration-200 focus:outline-none ${
          open
            ? 'ring-2 ring-[#C88A55] shadow-luxury-sm'
            : error
              ? 'ring-2 ring-rose-400'
              : 'ring-1 ring-[#1B362D]/10 hover:ring-[#C88A55]/60 focus-visible:ring-2 focus-visible:ring-[#C88A55]'
        }`
      : `group flex w-full flex-col rounded-2xl border bg-white px-4 py-3 text-left transition-all duration-200 focus:outline-none ${
          open
            ? 'border-[#C88A55] ring-2 ring-[#C88A55]/25 shadow-luxury-sm'
            : error
              ? 'border-rose-300 bg-rose-50/40'
              : 'border-[#1B362D]/15 hover:border-[#C88A55]/60 focus-visible:border-[#C88A55] focus-visible:ring-2 focus-visible:ring-[#C88A55]/25'
        }`;

  const popoverNode =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-modal="false"
                aria-label={`${label} calendar`}
                onPointerEnter={handlePointerEnterPopover}
                onPointerLeave={handlePointerLeave}
                initial={{
                  opacity: 0,
                  y: coords.placement === 'bottom' ? -6 : 6,
                  scale: 0.98,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === 'bottom' ? -4 : 4,
                  scale: 0.98,
                }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  maxHeight: coords.maxHeight,
                }}
                className="z-50 overflow-y-auto rounded-2xl border border-[#1B362D]/12 bg-[#FAF8F5] shadow-[0_24px_60px_-15px_rgba(27,54,45,0.24)]"
              >
                {/* Popover Top Banner */}
                <div className="flex items-center justify-between border-b border-[#1B362D]/10 bg-[#FAF8F5] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#C88A55]" />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1B362D]">
                      {mode === 'checkOut'
                        ? 'Select Check-out'
                        : 'Select Check-in'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isLoadingDates && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C88A55]" />
                    )}
                    {previewNights > 0 && (
                      <span className="rounded-full bg-[#1B362D]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B362D]">
                        {previewNights}{' '}
                        {previewNights === 1 ? 'night' : 'nights'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Main White Calendar Body */}
                <div className="bg-white px-4 pt-3.5 pb-4">
                  {/* Month Navigation */}
                  <div className="mb-3.5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handlePrevMonth}
                      disabled={!canGoPrevMonth}
                      aria-label="Previous month"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1B362D]/15 bg-[#FAF8F5] text-[#1B362D] transition-colors hover:border-[#C88A55]/60 hover:bg-[#C88A55]/10 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <span className="font-serif text-lg font-semibold tracking-tight text-[#1B362D]">
                      {MONTH_NAMES[viewMonth]} {viewYear}
                    </span>

                    <button
                      type="button"
                      onClick={handleNextMonth}
                      aria-label="Next month"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1B362D]/15 bg-[#FAF8F5] text-[#1B362D] transition-colors hover:border-[#C88A55]/60 hover:bg-[#C88A55]/10"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Weekday Headers */}
                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                    {WEEKDAYS.map((day) => (
                      <div key={day} className="py-1">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar Days Grid */}
                  <div
                    className="mt-1 grid grid-cols-7 gap-y-1 gap-x-0.5"
                    onMouseLeave={() => setHoveredDate(null)}
                  >
                    {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                      <div key={`empty-${idx}`} aria-hidden="true" />
                    ))}

                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(
                      (day) => {
                        const iso = toIsoDate(viewYear, viewMonth, day);
                        const isPast = iso < todayStr;
                        const isBlocked = disabledSet.has(iso);
                        const disabled = isDateDisabled(iso);

                        const isStart = Boolean(
                          activeRangeStart && iso === activeRangeStart
                        );
                        const isEnd = Boolean(
                          rangeEnd && iso === rangeEnd
                        );
                        const isHoverEnd = Boolean(
                          !isEnd &&
                            mode === 'checkOut' &&
                            activeRangeEnd &&
                            iso === activeRangeEnd &&
                            hoveredDate === iso
                        );
                        const isSelectedEndpoint =
                          isStart || isEnd || iso === value;

                        const isInRange = Boolean(
                          activeRangeStart &&
                            activeRangeEnd &&
                            iso > activeRangeStart &&
                            iso < activeRangeEnd
                        );

                        const isCheckOutOnlyMorning =
                          mode === 'checkOut' &&
                          firstBlockedAfterCheckIn === iso &&
                          !disabled;

                        let cellClass =
                          'text-[#1B362D] hover:bg-[#C88A55]/20 hover:text-[#1B362D]';

                        if (isSelectedEndpoint) {
                          cellClass =
                            'bg-[#1B362D] text-white font-semibold shadow-sm';
                        } else if (isHoverEnd) {
                          cellClass =
                            'bg-[#1B362D]/85 text-white font-semibold';
                        } else if (isInRange) {
                          cellClass =
                            'bg-[#C88A55]/20 text-[#1B362D] font-medium hover:bg-[#C88A55]/30';
                        } else if (isCheckOutOnlyMorning) {
                          cellClass =
                            'border border-dashed border-[#C88A55] bg-[#C88A55]/10 text-[#1B362D] hover:bg-[#C88A55]/25';
                        } else if (isPast) {
                          cellClass =
                            'text-charcoal-muted opacity-40 cursor-not-allowed';
                        } else if (isBlocked) {
                          cellClass =
                            'text-charcoal-muted opacity-40 line-through decoration-charcoal-muted/70 cursor-not-allowed';
                        } else if (disabled) {
                          cellClass =
                            'text-charcoal-muted opacity-40 cursor-not-allowed';
                        }

                        const showNotAvailableTooltip =
                          disabled && !isSelectedEndpoint;
                        const colIndex = (firstDayOfMonth + day - 1) % 7;
                        const tooltipAlignClass =
                          colIndex === 0
                            ? 'left-0'
                            : colIndex === 6
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2';

                        const ariaLabelText = isPast
                          ? `${formatReadableDate(iso)} — Not Available`
                          : isCheckOutOnlyMorning
                            ? `${formatReadableDate(iso)} — Available for morning check-out`
                            : isBlocked || disabled
                              ? `${formatReadableDate(iso)} — Not Available`
                              : formatReadableDate(iso);

                        return (
                          <div
                            key={iso}
                            className="group/day relative flex items-center justify-center"
                          >
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => handleDaySelect(iso)}
                              onMouseEnter={() => {
                                if (!disabled) setHoveredDate(iso);
                              }}
                              aria-label={ariaLabelText}
                              aria-pressed={isSelectedEndpoint}
                              title={
                                showNotAvailableTooltip
                                  ? undefined
                                  : isCheckOutOnlyMorning
                                    ? 'Available for morning check-out'
                                    : formatReadableDate(iso)
                              }
                              className={`relative flex h-9 w-full items-center justify-center rounded-xl text-xs transition-colors duration-150 ${cellClass}`}
                            >
                              <span>{day}</span>
                              {iso === todayStr && !isSelectedEndpoint && (
                                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#C88A55]" />
                              )}
                            </button>

                            {showNotAvailableTooltip && (
                              <span
                                role="tooltip"
                                className={`pointer-events-none absolute bottom-full z-20 mb-1.5 whitespace-nowrap rounded bg-[#1B362D] px-2 py-0.5 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/day:opacity-100 ${tooltipAlignClass}`}
                              >
                                Not Available
                              </span>
                            )}
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Popover Footer Legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1B362D]/10 bg-[#FAF8F5] px-4 py-2.5 text-[11px] text-charcoal-muted">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1B362D]" />
                      Selected
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#C88A55]/35 ring-1 ring-[#C88A55]/50" />
                      Stay
                    </span>
                    {(showLegend || disabledDates.length > 0) && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-charcoal-muted/30" />
                        Unavailable
                      </span>
                    )}
                  </div>

                  {mode === 'checkOut' && !rangeEnd && rangeStart && (
                    <span className="font-medium text-[#B0703E]">
                      Pick departure
                    </span>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={handleTriggerClick}
        onPointerEnter={handlePointerEnterTrigger}
        onPointerLeave={handlePointerLeave}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={triggerStyles}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-muted">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#C88A55]" />
            <span>{label}</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#1B362D]/45 transition-transform duration-200 ${
              open ? 'rotate-180 text-[#C88A55]' : 'group-hover:text-[#1B362D]'
            }`}
          />
        </span>

        <span
          className={`mt-1 block w-full truncate text-sm font-semibold ${
            formattedValue ? 'text-[#1B362D]' : 'font-normal text-charcoal-muted/70'
          }`}
        >
          {formattedValue || placeholder}
        </span>
      </button>

      {popoverNode}
    </div>
  );
}

export default LuxuryDatePicker;
