import { AppError } from './AppError';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Parses a date input (ISO string, YYYY-MM-DD, or Date) and normalizes it
 * to 00:00:00.000 UTC so date-only booking comparisons never drift across timezones.
 */
export const normalizeToUtcDate = (input: string | Date, fieldName = 'date'): Date => {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new AppError(`Invalid ${fieldName}.`, 400);
    }
    return new Date(
      Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate())
    );
  }

  if (typeof input !== 'string' || !input.trim()) {
    throw new AppError(`${fieldName} is required.`, 400);
  }

  const trimmed = input.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new AppError(`Invalid calendar date for ${fieldName}.`, 400);
    }
    return date;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`Invalid ${fieldName}. Expected YYYY-MM-DD or ISO date string.`, 400);
  }

  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

export const getTodayUtc = (): Date => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
};

export const getNightsBetween = (checkIn: Date, checkOut: Date): number => {
  const diff = checkOut.getTime() - checkIn.getTime();
  return Math.round(diff / MS_PER_DAY);
};

export const formatDateOnlyUtc = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Expands [checkIn, checkOut) into individual occupied YYYY-MM-DD night strings.
 * Note: checkOut day itself is NOT occupied (another guest can check in on checkOut day).
 */
export const expandDateRangeToNights = (
  checkIn: Date,
  checkOut: Date,
  clampStart?: Date,
  clampEnd?: Date
): string[] => {
  const startMs = clampStart
    ? Math.max(checkIn.getTime(), clampStart.getTime())
    : checkIn.getTime();
  const endMs = clampEnd
    ? Math.min(checkOut.getTime(), clampEnd.getTime())
    : checkOut.getTime();

  const dates: string[] = [];
  for (let current = startMs; current < endMs; current += MS_PER_DAY) {
    dates.push(formatDateOnlyUtc(new Date(current)));
  }
  return dates;
};
