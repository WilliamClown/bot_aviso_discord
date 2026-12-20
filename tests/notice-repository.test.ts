import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openDatabase } from "../src/db/database.js";
import { NoticeRepository } from "../src/db/notice-repository.js";
import { zonedLocalToUtcMs } from "../src/domain/time.js";

const TZ = "America/Sao_Paulo";
const now = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);

function setup() {
  const db = openDatabase(":memory:");
  return new NoticeRepository(db);
}

describe("NoticeRepository", () => {
  it("grava e lista aviso do servidor", () => {
    const repo = setup();
    const created = repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Bom dia",
      scheduleType: "daily",
      times: ["08:00"],
      onceDate: null,
      timezone: TZ,
      createdBy: "u1",
      nowMs: now,
    });

    assert.equal(created.id, 1);
    assert.equal(repo.listByGuild("g1").length, 1);
    assert.equal(repo.listByGuild("outro").length, 0);
  });

  it("não devolve aviso de outro servidor pelo id", () => {
    const repo = setup();
    repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Bom dia",
      scheduleType: "daily",
      times: ["08:00"],
      onceDate: null,
      timezone: TZ,
      createdBy: "u1",
      nowMs: now,
    });
    assert.equal(repo.findByGuildAndId("g2", 1), null);
    assert.equal(repo.delete("g2", 1), false);
  });

  it("pausa e retoma aviso diário", () => {
    const repo = setup();
    repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Bom dia",
      scheduleType: "daily",
      times: ["08:00"],
      onceDate: null,
      timezone: TZ,
      createdBy: "u1",
      nowMs: now,
    });

    const paused = repo.setPaused("g1", 1, true, now);
    assert.equal(paused?.status, "paused");
    assert.equal(repo.listDue(now + 24 * 60 * 60 * 1000).length, 0);

    const resumed = repo.setPaused("g1", 1, false, now);
    assert.equal(resumed?.status, "active");
    assert.ok(resumed?.nextRunAt);
  });
});
