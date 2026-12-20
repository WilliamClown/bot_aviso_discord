import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { computeInitialNextRun } from "../domain/schedule.js";
import type { CreateNoticeInput, Notice, NoticeStatus, ScheduleType } from "../domain/types.js";

interface NoticeRow {
  id: number;
  guild_id: string;
  channel_id: string;
  message: string;
  schedule_type: ScheduleType;
  times_json: string;
  once_date: string | null;
  timezone: string;
  enabled: number;
  status: NoticeStatus;
  last_sent_at: number | null;
  last_sent_slot: string | null;
  next_run_at: number | null;
  created_by: string;
  created_at: number;
}

function asNoticeRow(row: Record<string, SQLOutputValue>): NoticeRow {
  return row as unknown as NoticeRow;
}

function mapRow(row: NoticeRow): Notice {
  return {
    id: row.id,
    guildId: row.guild_id,
    channelId: row.channel_id,
    message: row.message,
    scheduleType: row.schedule_type,
    times: JSON.parse(row.times_json) as string[],
    onceDate: row.once_date,
    timezone: row.timezone,
    enabled: row.enabled === 1,
    status: row.status,
    lastSentAt: row.last_sent_at,
    lastSentSlot: row.last_sent_slot,
    nextRunAt: row.next_run_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export class NoticeRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(input: CreateNoticeInput): Notice {
    const next = computeInitialNextRun({
      scheduleType: input.scheduleType,
      times: input.times,
      onceDate: input.onceDate,
      timezone: input.timezone,
      nowMs: input.nowMs,
    });

    const result = this.db
      .prepare(
        `INSERT INTO notices (
          guild_id, channel_id, message, schedule_type, times_json, once_date,
          timezone, enabled, status, next_run_at, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'active', ?, ?, ?)`,
      )
      .run(
        input.guildId,
        input.channelId,
        input.message,
        input.scheduleType,
        JSON.stringify(input.times),
        input.onceDate,
        input.timezone,
        next.nextRunAt,
        input.createdBy,
        input.nowMs,
      );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error("Falha ao gravar o aviso.");
    }
    return created;
  }

  findById(id: number): Notice | null {
    const row = this.db.prepare("SELECT * FROM notices WHERE id = ?").get(id);
    return row ? mapRow(asNoticeRow(row)) : null;
  }

  findByGuildAndId(guildId: string, id: number): Notice | null {
    const row = this.db
      .prepare("SELECT * FROM notices WHERE guild_id = ? AND id = ?")
      .get(guildId, id);
    return row ? mapRow(asNoticeRow(row)) : null;
  }

  listByGuild(guildId: string): Notice[] {
    const rows = this.db
      .prepare("SELECT * FROM notices WHERE guild_id = ? ORDER BY id ASC")
      .all(guildId);
    return rows.map((row) => mapRow(asNoticeRow(row)));
  }

  listDue(nowMs: number): Notice[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM notices
         WHERE enabled = 1
           AND status = 'active'
           AND next_run_at IS NOT NULL
           AND next_run_at <= ?
         ORDER BY next_run_at ASC, id ASC`,
      )
      .all(nowMs);
    return rows.map((row) => mapRow(asNoticeRow(row)));
  }

  markSent(id: number, sentAt: number, slot: string, nextRunAt: number | null, status: NoticeStatus): void {
    this.db
      .prepare(
        `UPDATE notices
         SET last_sent_at = ?, last_sent_slot = ?, next_run_at = ?, status = ?, enabled = ?
         WHERE id = ?`,
      )
      .run(sentAt, slot, nextRunAt, status, status === "active" ? 1 : 0, id);
  }

  markExpired(id: number): void {
    this.db
      .prepare(
        `UPDATE notices
         SET status = 'expired', enabled = 0, next_run_at = NULL
         WHERE id = ?`,
      )
      .run(id);
  }

  setPaused(guildId: string, id: number, paused: boolean, nowMs: number): Notice | null {
    const notice = this.findByGuildAndId(guildId, id);
    if (!notice) {
      return null;
    }
    if (notice.status === "completed" || notice.status === "expired") {
      return notice;
    }

    if (paused) {
      this.db
        .prepare(
          `UPDATE notices SET status = 'paused', enabled = 0 WHERE guild_id = ? AND id = ?`,
        )
        .run(guildId, id);
      return this.findByGuildAndId(guildId, id);
    }

    const next = computeInitialNextRun({
      scheduleType: notice.scheduleType,
      times: notice.times,
      onceDate: notice.onceDate,
      timezone: notice.timezone,
      nowMs,
    });

    if (notice.scheduleType === "once" && next.nextRunAt <= nowMs) {
      this.db
        .prepare(
          `UPDATE notices SET status = 'expired', enabled = 0, next_run_at = NULL
           WHERE guild_id = ? AND id = ?`,
        )
        .run(guildId, id);
      return this.findByGuildAndId(guildId, id);
    }

    this.db
      .prepare(
        `UPDATE notices
         SET status = 'active', enabled = 1, next_run_at = ?
         WHERE guild_id = ? AND id = ?`,
      )
      .run(next.nextRunAt, guildId, id);
    return this.findByGuildAndId(guildId, id);
  }

  delete(guildId: string, id: number): boolean {
    const result = this.db
      .prepare("DELETE FROM notices WHERE guild_id = ? AND id = ?")
      .run(guildId, id);
    return Number(result.changes) > 0;
  }
}
