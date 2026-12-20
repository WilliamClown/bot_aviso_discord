import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeInitialNextRun,
  computeNextDailyRun,
  shouldExpireOnce,
} from "../src/domain/schedule.js";
import { zonedLocalToUtcMs } from "../src/domain/time.js";
import type { Notice } from "../src/domain/types.js";

const TZ = "America/Sao_Paulo";

describe("computeNextDailyRun", () => {
  it("escolhe o próximo horário do mesmo dia", () => {
    const now = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 9, minute: 0 }, TZ);
    const next = computeNextDailyRun(["08:00", "18:00"], TZ, now, false);
    const expected = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 18, minute: 0 }, TZ);
    assert.equal(next.nextRunAt, expected);
    assert.equal(next.slot, "2026-12-19T18:00");
  });

  it("vai para o dia seguinte depois do último horário", () => {
    const now = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 18, minute: 0 }, TZ);
    const next = computeNextDailyRun(["08:00", "18:00"], TZ, now, false);
    const expected = zonedLocalToUtcMs({ year: 2026, month: 12, day: 20 }, { hour: 8, minute: 0 }, TZ);
    assert.equal(next.nextRunAt, expected);
  });
});

describe("computeInitialNextRun", () => {
  it("agenda aviso único na data e hora pedidas", () => {
    const now = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);
    const next = computeInitialNextRun({
      scheduleType: "once",
      times: ["08:00"],
      onceDate: "2026-12-19",
      timezone: TZ,
      nowMs: now,
    });
    assert.equal(next.slot, "2026-12-19T08:00");
  });
});

describe("shouldExpireOnce", () => {
  it("expira aviso único atrasado além da janela de 1 hora", () => {
    const due = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 8, minute: 0 }, TZ);
    const notice = {
      scheduleType: "once",
      nextRunAt: due,
    } as Notice;
    assert.equal(shouldExpireOnce(notice, due + 60 * 60 * 1000 + 1), true);
    assert.equal(shouldExpireOnce(notice, due + 30 * 60 * 1000), false);
  });
});
