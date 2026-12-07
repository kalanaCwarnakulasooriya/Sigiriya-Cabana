import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';

export interface LuxurySelectOption<T extends string | number = string> {
  value: T;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface LuxurySelectProps<T extends string | number = string> {
  label?: string;
  value: T;
  options: readonly LuxurySelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  icon?: LucideIcon;
  variant?: 'hero' | 'field';
  labelClassName?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  openOnHover?: boolean;
  hoverCloseDelayMs?: number;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function LuxurySelect<T extends string | number = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  icon: Icon,
  variant = 'field',
  labelClassName,
  className = '',
  id,
  disabled = false,
  openOnHover = true,
  hoverCloseDelayMs = 150,
  isOpen,
  onOpenChange,
}: LuxurySelectProps<T>) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isOpen !== undefined ? isOpen : internalOpen;
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef<number>(0);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => cancelCloseTimer(), [cancelCloseTimer]);

  const setOpenState = useCallback(
    (next: boolean) => {
      if (isOpen === undefined) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [isOpen, onOpenChange]
  );

  const closeMenu = useCallback(
    (returnFocus = false) => {
      cancelCloseTimer();
      setOpenState(false);
      setHighlightedIndex(-1);
      if (returnFocus) {
        triggerRef.current?.focus({ preventScroll: true });
      }
    },
    [cancelCloseTimer, setOpenState]
  );

  const findNextEnabledIndex = useCallback(
    (startIndex: number, step: 1 | -1): number => {
      if (options.length === 0) return -1;
      for (let i = 0; i < options.length; i++) {
        const idx =
          (startIndex + step * (i + 1) + options.length) % options.length;
        if (!options[idx]?.disabled) {
          return idx;
        }
      }
      return -1;
    },
    [options]
  );

  const openMenu = useCallback(() => {
    if (disabled) return;
    cancelCloseTimer();
    setOpenState(true);
    if (selectedIndex >= 0 && !options[selectedIndex]?.disabled) {
      setHighlightedIndex(selectedIndex);
    } else {
      const firstEnabled = options.findIndex((opt) => !opt.disabled);
      setHighlightedIndex(firstEnabled);
    }
  }, [disabled, cancelCloseTimer, setOpenState, selectedIndex, options]);

  const handlePointerEnterTrigger = (
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (!openOnHover || disabled || e.pointerType !== 'mouse') return;
    cancelCloseTimer();
    if (!open) {
      openedByHoverAtRef.current = Date.now();
      openMenu();
    }
  };

  const scheduleHoverClose = useCallback(() => {
    if (!openOnHover) return;
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setOpenState(false);
      setHighlightedIndex(-1);
    }, hoverCloseDelayMs);
  }, [openOnHover, cancelCloseTimer, setOpenState, hoverCloseDelayMs]);

  const handlePointerLeave = (
    e: ReactPointerEvent<HTMLButtonElement | HTMLDivElement>
  ) => {
    if (!openOnHover || e.pointerType !== 'mouse') return;
    scheduleHoverClose();
  };

  const handlePointerEnterMenu = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!openOnHover || e.pointerType !== 'mouse') return;
    cancelCloseTimer();
  };

  const handleTriggerClick = () => {
    cancelCloseTimer();
    if (open) {
      if (Date.now() - openedByHoverAtRef.current < 350) {
        return;
      }
      closeMenu(false);
    } else {
      openedByHoverAtRef.current = 0;
      openMenu();
    }
  };

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 12;
    const gap = 8;

    const hasLongOption = options.some(
      (opt) => opt.label.length > 26 || Boolean(opt.disabledReason)
    );
    const minMenuWidth = hasLongOption
      ? Math.max(rect.width, 380)
      : variant === 'hero'
        ? Math.max(rect.width, 190)
        : rect.width;
    const width = Math.min(minMenuWidth, viewportWidth - margin * 2);
    const estimatedHeight = Math.min(options.length * 52 + 16, 340);
    const measuredHeight = menuRef.current?.offsetHeight || estimatedHeight;

    let left = rect.left;
    if (left + width > viewportWidth - margin) {
      left = Math.max(margin, rect.right - width);
    }
    if (left + width > viewportWidth - margin) {
      left = Math.max(margin, viewportWidth - width - margin);
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = viewportHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    let placement: 'bottom' | 'top' = 'bottom';
    let top = rect.bottom + gap;
    let maxHeight = Math.max(140, Math.min(300, spaceBelow - gap));

    if (spaceBelow < measuredHeight && spaceAbove > spaceBelow) {
      placement = 'top';
      maxHeight = Math.max(140, Math.min(300, spaceAbove - gap));
      const effectiveHeight = Math.min(measuredHeight, maxHeight);
      top = Math.max(margin, rect.top - effectiveHeight - gap);
    }

    setCoords({ top, left, width, maxHeight, placement });
  }, [options.length, variant]);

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
  }, [open, updatePosition]);

  // Click-outside & Escape handling (capturing Escape so parent modals stay open)
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeMenu(true);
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
  }, [open, closeMenu]);

  const handleSelect = (option: LuxurySelectOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    closeMenu(true);
  };

  const handleTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) => findNextEnabledIndex(prev, 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) =>
          findNextEnabledIndex(prev < 0 ? 0 : prev, -1)
        );
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (
        highlightedIndex >= 0 &&
        highlightedIndex < options.length &&
        !options[highlightedIndex].disabled
      ) {
        handleSelect(options[highlightedIndex]);
      } else {
        closeMenu(true);
      }
    } else if (e.key === 'Tab' && open) {
      closeMenu(false);
    }
  };

  const listboxId = id ? `${id}-listbox` : undefined;

  const menuNode =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-label={label || placeholder}
                onPointerEnter={handlePointerEnterMenu}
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
                transition={{ duration: 0.15, ease: 'easeOut' }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  maxHeight: coords.maxHeight,
                }}
                className="z-50 overflow-y-auto rounded-2xl border border-stone-200 bg-white py-2 shadow-2xl"
              >
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isDisabled = Boolean(opt.disabled);
                  const isHighlighted = !isDisabled && idx === highlightedIndex;

                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      role="option"
                      disabled={isDisabled}
                      aria-disabled={isDisabled}
                      aria-selected={isSelected}
                      onMouseEnter={() => {
                        if (!isDisabled) setHighlightedIndex(idx);
                      }}
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors duration-150 ${
                        isDisabled
                          ? 'cursor-not-allowed text-[#1B362D] opacity-45'
                          : isSelected
                            ? 'bg-[#C88A55]/15 font-medium text-[#1B362D]'
                            : isHighlighted
                              ? 'bg-[#FAF8F5] text-[#1B362D]'
                              : 'text-[#1B362D] hover:bg-[#FAF8F5] hover:text-[#1B362D]'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="leading-snug">{opt.label}</span>
                        {isDisabled && opt.disabledReason && (
                          <span className="inline-flex shrink-0 items-center rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-charcoal-muted">
                            {opt.disabledReason}
                          </span>
                        )}
                      </div>
                      {isSelected && !isDisabled && (
                        <Check className="h-4 w-4 shrink-0 text-[#1B362D]" />
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  if (variant === 'hero') {
    return (
      <div className={`relative ${className}`}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          onClick={handleTriggerClick}
          onPointerEnter={handlePointerEnterTrigger}
          onPointerLeave={handlePointerLeave}
          onKeyDown={handleTriggerKeyDown}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          className={`group flex h-full w-full flex-col justify-center rounded-2xl bg-white px-4 py-3 text-left transition-all duration-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
            open
              ? 'ring-2 ring-[#C88A55] shadow-luxury-sm'
              : 'ring-1 ring-[#1B362D]/10 hover:ring-[#C88A55]/60 focus-visible:ring-2 focus-visible:ring-[#C88A55]'
          }`}
        >
          {label && (
            <span className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-muted">
                {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#C88A55]" />}
                <span>{label}</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#1B362D]/45 transition-transform duration-200 ${
                  open ? 'rotate-180 text-[#C88A55]' : 'group-hover:text-[#1B362D]'
                }`}
              />
            </span>
          )}
          <span className="mt-1 block w-full truncate text-sm font-semibold text-[#1B362D]">
            {selectedOption?.label ?? placeholder}
          </span>
        </button>

        {menuNode}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      {label && (
        <span
          className={
            labelClassName ||
            'block text-xs font-semibold uppercase tracking-wider text-forest/80'
          }
        >
          {label}
        </span>
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={handleTriggerClick}
        onPointerEnter={handlePointerEnterTrigger}
        onPointerLeave={handlePointerLeave}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        className={`group mt-1 flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all duration-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          open
            ? 'border-[#C88A55] bg-white text-[#1B362D] ring-2 ring-[#C88A55]/20 shadow-luxury-sm'
            : 'border-[#1B362D]/15 bg-[#FAF8F5] text-[#1B362D] hover:border-[#C88A55]/60 focus-visible:border-[#C88A55] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#C88A55]/20'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon className="h-4 w-4 shrink-0 text-[#C88A55]" />}
          <span className="truncate font-medium">
            {selectedOption?.label ?? placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#1B362D]/55 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#C88A55]' : 'group-hover:text-[#1B362D]'
          }`}
        />
      </button>

      {menuNode}
    </div>
  );
}

export default LuxurySelect;
