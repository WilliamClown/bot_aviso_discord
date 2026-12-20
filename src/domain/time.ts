const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_BR_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const DATE_ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface ClockTime {
  hour: number;
  minute: number;
}

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function parseTimeHHmm(value: string): ClockTime | null {
  const match = TIME_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function parseTimesList(value: string): string[] | null {
  const parts = value
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    return null;
  }

  const unique = new Set<string>();
  for (const part of parts) {
    const parsed = parseTimeHHmm(part);
    if (!parsed) {
      return null;
    }
    unique.add(formatTime(parsed));
  }

  return [...unique].sort();
}

export function formatTime(time: ClockTime): string {
  return `${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;
}

export function parseDateBr(value: string): CalendarDate | null {
  const match = DATE_BR_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (!isValidCalendarDate({ year, month, day })) {
    return null;
  }
  return { year, month, day };
}

export function parseDateIso(value: string): CalendarDate | null {
  const match = DATE_ISO_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate({ year, month, day })) {
    return null;
  }
  return { year, month, day };
}

export function formatDateIso(date: CalendarDate): string {
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

export function formatDateBr(date: CalendarDate): string {
  return `${String(date.day).padStart(2, "0")}/${String(date.month).padStart(2, "0")}/${String(date.year).padStart(4, "0")}`;
}

export function isValidCalendarDate(date: CalendarDate): boolean {
  if (date.month < 1 || date.month > 12 || date.day < 1 || date.day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return (
    probe.getUTCFullYear() === date.year &&
    probe.getUTCMonth() === date.month - 1 &&
    probe.getUTCDate() === date.day
  );
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function zonedParts(utcMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const value = parts.find((part) => part.type === type)?.value;
    return Number(value);
  };
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

function offsetMsAt(utcMs: number, timeZone: string): number {
  const local = zonedParts(utcMs, timeZone);
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second,
  );
  return asUtc - utcMs;
}

export function zonedLocalToUtcMs(
  date: CalendarDate,
  time: ClockTime,
  timeZone: string,
): number {
  const wallAsUtc = Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute, 0);
  const firstOffset = offsetMsAt(wallAsUtc, timeZone);
  const firstGuess = wallAsUtc - firstOffset;
  const secondOffset = offsetMsAt(firstGuess, timeZone);
  return wallAsUtc - secondOffset;
}

export function zonedDateFromUtc(utcMs: number, timeZone: string): CalendarDate {
  const local = zonedParts(utcMs, timeZone);
  return { year: local.year, month: local.month, day: local.day };
}

export function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  const utc = Date.UTC(date.year, date.month - 1, date.day + days);
  const shifted = new Date(utc);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function slotKey(date: CalendarDate, timeHHmm: string): string {
  return `${formatDateIso(date)}T${timeHHmm}`;
}
