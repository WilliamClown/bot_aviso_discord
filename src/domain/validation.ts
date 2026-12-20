import { DISCORD_MESSAGE_MAX } from "./limits.js";
import {
  formatDateIso,
  isValidTimeZone,
  parseDateBr,
  parseTimesList,
} from "./time.js";
import { computeInitialNextRun } from "./schedule.js";
import type { ScheduleType } from "./types.js";

export interface CreateNoticeDraft {
  message: string;
  scheduleType: ScheduleType;
  timesRaw: string;
  dateRaw: string | null;
  timezone: string;
  nowMs: number;
}

export interface ValidatedNoticeDraft {
  message: string;
  scheduleType: ScheduleType;
  times: string[];
  onceDate: string | null;
  timezone: string;
  nextRunAt: number;
}

export type ValidationResult =
  | { ok: true; value: ValidatedNoticeDraft }
  | { ok: false; error: string };

export function validateCreateNotice(draft: CreateNoticeDraft): ValidationResult {
  const message = draft.message.trim();
  if (message.length === 0) {
    return { ok: false, error: "A mensagem não pode ficar vazia." };
  }
  if (message.length > DISCORD_MESSAGE_MAX) {
    return {
      ok: false,
      error: `A mensagem pode ter no máximo ${DISCORD_MESSAGE_MAX} caracteres.`,
    };
  }
  if (!isValidTimeZone(draft.timezone)) {
    return { ok: false, error: `Fuso horário inválido: ${draft.timezone}` };
  }

  const times = parseTimesList(draft.timesRaw);
  if (!times) {
    return {
      ok: false,
      error: "Informe horários no formato HH:MM. Para vários horários, separe por vírgula.",
    };
  }

  if (draft.scheduleType === "once") {
    if (times.length !== 1) {
      return { ok: false, error: "Aviso único aceita apenas um horário." };
    }
    if (!draft.dateRaw) {
      return { ok: false, error: "Aviso único exige a data no formato DD/MM/AAAA." };
    }
    const date = parseDateBr(draft.dateRaw);
    if (!date) {
      return { ok: false, error: "Data inválida. Use DD/MM/AAAA." };
    }
    const onceDate = formatDateIso(date);
    const next = computeInitialNextRun({
      scheduleType: "once",
      times,
      onceDate,
      timezone: draft.timezone,
      nowMs: draft.nowMs,
    });
    if (next.nextRunAt <= draft.nowMs) {
      return { ok: false, error: "A data e o horário do aviso único precisam estar no futuro." };
    }
    return {
      ok: true,
      value: {
        message,
        scheduleType: "once",
        times,
        onceDate,
        timezone: draft.timezone,
        nextRunAt: next.nextRunAt,
      },
    };
  }

  if (draft.dateRaw) {
    return { ok: false, error: "Aviso diário não usa data. Informe só os horários." };
  }

  const next = computeInitialNextRun({
    scheduleType: "daily",
    times,
    onceDate: null,
    timezone: draft.timezone,
    nowMs: draft.nowMs,
  });

  return {
    ok: true,
    value: {
      message,
      scheduleType: "daily",
      times,
      onceDate: null,
      timezone: draft.timezone,
      nextRunAt: next.nextRunAt,
    },
  };
}
