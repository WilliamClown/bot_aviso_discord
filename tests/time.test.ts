import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseDateBr,
  parseTimeHHmm,
  parseTimesList,
  zonedLocalToUtcMs,
} from "../src/domain/time.js";

describe("parseTimeHHmm", () => {
  it("aceita horário válido", () => {
    assert.deepEqual(parseTimeHHmm("08:05"), { hour: 8, minute: 5 });
  });

  it("rejeita horário inválido", () => {
    assert.equal(parseTimeHHmm("24:00"), null);
    assert.equal(parseTimeHHmm("8:00"), null);
  });
});

describe("parseTimesList", () => {
  it("ordena e remove duplicados", () => {
    assert.deepEqual(parseTimesList("18:00, 08:00, 18:00"), ["08:00", "18:00"]);
  });

  it("rejeita lista com horário inválido", () => {
    assert.equal(parseTimesList("08:00, xx"), null);
  });
});

describe("parseDateBr", () => {
  it("aceita data brasileira válida", () => {
    assert.deepEqual(parseDateBr("19/12/2026"), { year: 2026, month: 12, day: 19 });
  });

  it("rejeita 31/02", () => {
    assert.equal(parseDateBr("31/02/2026"), null);
  });
});

describe("zonedLocalToUtcMs", () => {
  it("converte America/Sao_Paulo para UTC", () => {
    const utc = zonedLocalToUtcMs(
      { year: 2026, month: 12, day: 19 },
      { hour: 8, minute: 0 },
      "America/Sao_Paulo",
    );
    assert.equal(new Date(utc).toISOString(), "2026-12-19T11:00:00.000Z");
  });
});
