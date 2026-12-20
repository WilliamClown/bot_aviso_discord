import { DEFAULT_TIMEZONE } from "./domain/limits.js";
import { isValidTimeZone } from "./domain/time.js";

export interface AppConfig {
  token: string;
  clientId: string;
  guildId: string | null;
  timezone: string;
  databasePath: string;
  schedulerIntervalMs: number;
}

function required(name: string, value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value.trim();
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const timezone = (env.TZ ?? DEFAULT_TIMEZONE).trim() || DEFAULT_TIMEZONE;
  if (!isValidTimeZone(timezone)) {
    throw new Error(`TZ inválido: ${timezone}`);
  }

  const intervalRaw = env.SCHEDULER_INTERVAL_MS ?? "20000";
  const schedulerIntervalMs = Number(intervalRaw);
  if (!Number.isInteger(schedulerIntervalMs) || schedulerIntervalMs < 5000) {
    throw new Error("SCHEDULER_INTERVAL_MS deve ser um inteiro >= 5000.");
  }

  return {
    token: required("DISCORD_TOKEN", env.DISCORD_TOKEN),
    clientId: required("CLIENT_ID", env.CLIENT_ID),
    guildId: env.GUILD_ID?.trim() ? env.GUILD_ID.trim() : null,
    timezone,
    databasePath: (env.DATABASE_PATH ?? "data/avisos.db").trim() || "data/avisos.db",
    schedulerIntervalMs,
  };
}
