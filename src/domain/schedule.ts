import type { Notice, ScheduleType } from "./types.js";
import {
  addCalendarDays,
  parseDateIso,
  parseTimeHHmm,
  slotKey,
  zonedDateFromUtc,
  zonedLocalToUtcMs,
  type CalendarDate,
} from "./time.js";

export const ONCE_GRACE_MS = 60 * 60 * 1000;

export interface NextRun {
  nextRunAt: number;
  slot: string;
}

function requireTime(timeHHmm: string) {
  const parsed = parseTimeHHmm(timeHHmm);
  if (!parsed) {
    throw new Error(`Horário inválido: ${timeHHmm}`);
  }
  return parsed;
}

export function computeOnceRunAt(
  onceDateIso: string,
  timeHHmm: string,
  timeZone: string,
): NextRun {
  const date = parseDateIso(onceDateIso);
  if (!date) {
    throw new Error(`Data inválida: ${onceDateIso}`);
  }
  const time = requireTime(timeHHmm);
  return {
    nextRunAt: zonedLocalToUtcMs(date, time, timeZone),
    slot: slotKey(date, timeHHmm),
  };
}

export function computeNextDailyRun(
  times: string[],
  timeZone: string,
  nowMs: number,
  inclusive: boolean,
): NextRun {
  if (times.length === 0) {
    throw new Error("Aviso diário precisa de pelo menos um horário.");
  }

  const today = zonedDateFromUtc(nowMs, timeZone);
  const candidates: NextRun[] = [];

  for (const dayOffset of [0, 1]) {
    const date = addCalendarDays(today, dayOffset);
    for (const timeHHmm of times) {
      const time = requireTime(timeHHmm);
      const nextRunAt = zonedLocalToUtcMs(date, time, timeZone);
      const isDue = inclusive ? nextRunAt >= nowMs : nextRunAt > nowMs;
      if (isDue) {
        candidates.push({ nextRunAt, slot: slotKey(date, timeHHmm) });
      }
    }
  }

  candidates.sort((a, b) => a.nextRunAt - b.nextRunAt);
  const next = candidates[0];
  if (!next) {
    const tomorrow = addCalendarDays(today, 1);
    const firstTime = [...times].sort()[0]!;
    const time = requireTime(firstTime);
    return {
      nextRunAt: zonedLocalToUtcMs(tomorrow, time, timeZone),
      slot: slotKey(tomorrow, firstTime),
    };
  }
  return next;
}

export function computeInitialNextRun(input: {
  scheduleType: ScheduleType;
  times: string[];
  onceDate: string | null;
  timezone: string;
  nowMs: number;
}): NextRun {
  if (input.scheduleType === "once") {
    if (!input.onceDate || input.times.length !== 1) {
      throw new Error("Aviso único exige uma data e um horário.");
    }
    return computeOnceRunAt(input.onceDate, input.times[0]!, input.timezone);
  }
  return computeNextDailyRun(input.times, input.timezone, input.nowMs, true);
}

export function computeFollowingRun(notice: Notice, nowMs: number): NextRun | null {
  if (notice.scheduleType === "once") {
    return null;
  }
  return computeNextDailyRun(notice.times, notice.timezone, nowMs, false);
}

export function shouldExpireOnce(notice: Notice, nowMs: number): boolean {
  if (notice.scheduleType !== "once" || notice.nextRunAt === null) {
    return false;
  }
  return nowMs - notice.nextRunAt > ONCE_GRACE_MS;
}

export function currentDueSlot(notice: Notice): string | null {
  if (notice.nextRunAt === null) {
    return null;
  }
  const date = zonedDateFromUtc(notice.nextRunAt, notice.timezone);
  const time = notice.times.find((candidate) => {
    const parsed = parseTimeHHmm(candidate);
    if (!parsed) {
      return false;
    }
    return zonedLocalToUtcMs(date, parsed, notice.timezone) === notice.nextRunAt;
  });
  if (!time) {
    return slotKey(date, notice.times[0] ?? "00:00");
  }
  return slotKey(date, time);
}
