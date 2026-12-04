import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';

export interface LuxurySelectOption<T extends string | number = string> {
  value: T;
  label: string;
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
}: LuxurySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setHighlightedIndex(-1);
    if (returnFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    setOpen(true);
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [disabled, selectedIndex]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 12;
    const gap = 8;

    const hasLongOption = options.some((opt) => opt.label.length > 26);
    const minMenuWidth = hasLongOption
      ? Math.max(rect.width, 300)
      : variant === 'hero'
        ? Math.max(rect.width, 190)
        : rect.width;
    const width = Math.min(minMenuWidth, viewportWidth - margin * 2);
    const estimatedHeight = Math.min(options.length * 48 + 16, 320);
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

  const handleSelect = (optionValue: T) => {
    onChange(optionValue);
    closeMenu(true);
  };

  const handleTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) =>
          prev < options.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : options.length - 1
        );
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (highlightedIndex >= 0 && highlightedIndex < options.length) {
        handleSelect(options[highlightedIndex].value);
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
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt.value)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors duration-150 ${
                        isSelected
                          ? 'bg-[#C88A55]/15 font-medium text-[#1B362D]'
                          : isHighlighted
                            ? 'bg-[#FAF8F5] text-[#1B362D]'
                            : 'text-[#1B362D] hover:bg-[#FAF8F5] hover:text-[#1B362D]'
                      }`}
                    >
                      <span className="leading-snug">{opt.label}</span>
                      {isSelected && (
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
          onClick={() => (open ? closeMenu(false) : openMenu())}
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
        onClick={() => (open ? closeMenu(false) : openMenu())}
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
