export type ScheduleType = "once" | "daily";

export type NoticeStatus = "active" | "paused" | "completed" | "expired";

export interface Notice {
  id: number;
  guildId: string;
  channelId: string;
  message: string;
  scheduleType: ScheduleType;
  times: string[];
  onceDate: string | null;
  timezone: string;
  enabled: boolean;
  status: NoticeStatus;
  lastSentAt: number | null;
  lastSentSlot: string | null;
  nextRunAt: number | null;
  createdBy: string;
  createdAt: number;
}

export interface CreateNoticeInput {
  guildId: string;
  channelId: string;
  message: string;
  scheduleType: ScheduleType;
  times: string[];
  onceDate: string | null;
  timezone: string;
  createdBy: string;
  nowMs: number;
}
