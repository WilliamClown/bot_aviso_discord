import {
  computeFollowingRun,
  currentDueSlot,
  shouldExpireOnce,
} from "../domain/schedule.js";
import type { Notice } from "../domain/types.js";
import type { NoticeRepository } from "../db/notice-repository.js";

export interface NoticeSender {
  send(channelId: string, message: string): Promise<void>;
}

export interface DispatchReport {
  sent: number[];
  skippedDuplicate: number[];
  expired: number[];
  failed: Array<{ id: number; error: string }>;
}

export async function dispatchDueNotices(
  repository: NoticeRepository,
  sender: NoticeSender,
  nowMs: number,
): Promise<DispatchReport> {
  const report: DispatchReport = {
    sent: [],
    skippedDuplicate: [],
    expired: [],
    failed: [],
  };

  const due = repository.listDue(nowMs);
  for (const notice of due) {
    await dispatchOne(repository, sender, notice, nowMs, report);
  }
  return report;
}

async function dispatchOne(
  repository: NoticeRepository,
  sender: NoticeSender,
  notice: Notice,
  nowMs: number,
  report: DispatchReport,
): Promise<void> {
  if (shouldExpireOnce(notice, nowMs)) {
    repository.markExpired(notice.id);
    report.expired.push(notice.id);
    return;
  }

  const slot = currentDueSlot(notice);
  if (!slot) {
    return;
  }

  if (notice.lastSentSlot === slot) {
    advanceAfterSend(repository, notice, nowMs, slot, notice.lastSentAt ?? nowMs);
    report.skippedDuplicate.push(notice.id);
    return;
  }

  try {
    await sender.send(notice.channelId, notice.message);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    report.failed.push({ id: notice.id, error: message });
    return;
  }

  advanceAfterSend(repository, notice, nowMs, slot, nowMs);
  report.sent.push(notice.id);
}

function advanceAfterSend(
  repository: NoticeRepository,
  notice: Notice,
  nowMs: number,
  slot: string,
  sentAt: number,
): void {
  if (notice.scheduleType === "once") {
    repository.markSent(notice.id, sentAt, slot, null, "completed");
    return;
  }

  const following = computeFollowingRun(notice, nowMs);
  repository.markSent(
    notice.id,
    sentAt,
    slot,
    following?.nextRunAt ?? null,
    "active",
  );
}
