import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openDatabase } from "../src/db/database.js";
import { NoticeRepository } from "../src/db/notice-repository.js";
import { zonedLocalToUtcMs } from "../src/domain/time.js";
import { dispatchDueNotices } from "../src/scheduler/dispatcher.js";

const TZ = "America/Sao_Paulo";

describe("dispatchDueNotices", () => {
  it("envia aviso único e marca como concluído", async () => {
    const repo = new NoticeRepository(openDatabase(":memory:"));
    const createdAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);
    const dueAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 8, minute: 0 }, TZ);
    repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Começou",
      scheduleType: "once",
      times: ["08:00"],
      onceDate: "2026-12-19",
      timezone: TZ,
      createdBy: "u1",
      nowMs: createdAt,
    });

    const sent: string[] = [];
    const report = await dispatchDueNotices(
      repo,
      {
        send: async (_channelId, message) => {
          sent.push(message);
        },
      },
      dueAt,
    );

    assert.deepEqual(report.sent, [1]);
    assert.deepEqual(sent, ["Começou"]);
    assert.equal(repo.findById(1)?.status, "completed");
  });

  it("reagenda aviso diário para o próximo horário", async () => {
    const repo = new NoticeRepository(openDatabase(":memory:"));
    const createdAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);
    const dueAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 8, minute: 0 }, TZ);
    repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Bom dia",
      scheduleType: "daily",
      times: ["08:00", "18:00"],
      onceDate: null,
      timezone: TZ,
      createdBy: "u1",
      nowMs: createdAt,
    });

    await dispatchDueNotices(repo, { send: async () => undefined }, dueAt);
    const updated = repo.findById(1);
    const nextExpected = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 18, minute: 0 }, TZ);
    assert.equal(updated?.status, "active");
    assert.equal(updated?.nextRunAt, nextExpected);
  });

  it("não reenvia o mesmo slot se o envio já foi gravado", async () => {
    const repo = new NoticeRepository(openDatabase(":memory:"));
    const createdAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);
    const dueAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 8, minute: 0 }, TZ);
    repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Bom dia",
      scheduleType: "daily",
      times: ["08:00"],
      onceDate: null,
      timezone: TZ,
      createdBy: "u1",
      nowMs: createdAt,
    });

    repo.markSent(1, dueAt, "2026-12-19T08:00", dueAt, "active");

    let sends = 0;
    const report = await dispatchDueNotices(
      repo,
      {
        send: async () => {
          sends += 1;
        },
      },
      dueAt,
    );

    assert.equal(sends, 0);
    assert.deepEqual(report.skippedDuplicate, [1]);
  });

  it("expira aviso único atrasado demais", async () => {
    const repo = new NoticeRepository(openDatabase(":memory:"));
    const createdAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 7, minute: 0 }, TZ);
    const dueAt = zonedLocalToUtcMs({ year: 2026, month: 12, day: 19 }, { hour: 8, minute: 0 }, TZ);
    repo.create({
      guildId: "g1",
      channelId: "c1",
      message: "Atrasado",
      scheduleType: "once",
      times: ["08:00"],
      onceDate: "2026-12-19",
      timezone: TZ,
      createdBy: "u1",
      nowMs: createdAt,
    });

    const report = await dispatchDueNotices(
      repo,
      { send: async () => undefined },
      dueAt + 2 * 60 * 60 * 1000,
    );
    assert.deepEqual(report.expired, [1]);
    assert.equal(repo.findById(1)?.status, "expired");
  });
});
