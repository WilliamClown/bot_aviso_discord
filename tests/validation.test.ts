import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { zonedLocalToUtcMs } from "../src/domain/time.js";
import { validateCreateNotice } from "../src/domain/validation.js";

const TZ = "America/Sao_Paulo";
const now = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);

describe("validateCreateNotice", () => {
  it("aceita aviso diário com vários horários", () => {
    const result = validateCreateNotice({
      message: "Reunião",
      scheduleType: "daily",
      timesRaw: "08:00,18:30",
      dateRaw: null,
      timezone: TZ,
      nowMs: now,
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.value.times, ["08:00", "18:30"]);
    }
  });

  it("exige data no aviso único", () => {
    const result = validateCreateNotice({
      message: "Evento",
      scheduleType: "once",
      timesRaw: "20:00",
      dateRaw: null,
      timezone: TZ,
      nowMs: now,
    });
    assert.equal(result.ok, false);
  });

  it("rejeita aviso único no passado", () => {
    const result = validateCreateNotice({
      message: "Evento",
      scheduleType: "once",
      timesRaw: "06:00",
      dateRaw: "19/12/2026",
      timezone: TZ,
      nowMs: now,
    });
    assert.equal(result.ok, false);
  });

  it("rejeita mensagem vazia", () => {
    const result = validateCreateNotice({
      message: "   ",
      scheduleType: "daily",
      timesRaw: "08:00",
      dateRaw: null,
      timezone: TZ,
      nowMs: now,
    });
    assert.equal(result.ok, false);
  });
});
