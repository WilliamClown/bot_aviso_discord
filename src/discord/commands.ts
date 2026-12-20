import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type GuildTextBasedChannel,
} from "discord.js";
import type { NoticeRepository } from "../db/notice-repository.js";
import { formatDateBr, parseDateIso } from "../domain/time.js";
import type { Notice, ScheduleType } from "../domain/types.js";
import { validateCreateNotice } from "../domain/validation.js";
import { resolveBotChannelAccess } from "./channel-access.js";

const channelOption = {
  types: [ChannelType.GuildText, ChannelType.GuildAnnouncement] as const,
};

export const avisoCommand = new SlashCommandBuilder()
  .setName("aviso")
  .setDescription("Agenda e gerencia avisos do servidor")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName("diario")
      .setDescription("Cria um aviso que se repete todos os dias")
      .addStringOption((option) =>
        option.setName("mensagem").setDescription("Texto do aviso").setRequired(true).setMaxLength(2000),
      )
      .addStringOption((option) =>
        option
          .setName("horario")
          .setDescription("HH:MM, ou vários horários separados por vírgula (ex.: 08:00,18:00)")
          .setRequired(true),
      )
      .addChannelOption((option) =>
        option
          .setName("canal")
          .setDescription("Canal de destino. Padrão: canal atual")
          .addChannelTypes(...channelOption.types)
          .setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("unico")
      .setDescription("Cria um aviso único, com data e horário")
      .addStringOption((option) =>
        option.setName("mensagem").setDescription("Texto do aviso").setRequired(true).setMaxLength(2000),
      )
      .addStringOption((option) =>
        option.setName("horario").setDescription("Horário no formato HH:MM").setRequired(true),
      )
      .addStringOption((option) =>
        option.setName("data").setDescription("Data no formato DD/MM/AAAA").setRequired(true),
      )
      .addChannelOption((option) =>
        option
          .setName("canal")
          .setDescription("Canal de destino. Padrão: canal atual")
          .addChannelTypes(...channelOption.types)
          .setRequired(false),
      ),
  )
  .addSubcommand((sub) => sub.setName("listar").setDescription("Lista os avisos deste servidor"))
  .addSubcommand((sub) =>
    sub
      .setName("pausar")
      .setDescription("Pausa um aviso")
      .addIntegerOption((option) =>
        option.setName("id").setDescription("ID do aviso").setRequired(true).setMinValue(1),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("retomar")
      .setDescription("Retoma um aviso pausado")
      .addIntegerOption((option) =>
        option.setName("id").setDescription("ID do aviso").setRequired(true).setMinValue(1),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("excluir")
      .setDescription("Exclui um aviso")
      .addIntegerOption((option) =>
        option.setName("id").setDescription("ID do aviso").setRequired(true).setMinValue(1),
      ),
  );

export async function handleAvisoCommand(
  interaction: ChatInputCommandInteraction,
  repository: NoticeRepository,
  timezone: string,
  nowMs: number = Date.now(),
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId) {
    await replyEphemeral(interaction, "Este comando só funciona em servidor.");
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    await replyEphemeral(interaction, "Apenas administradores podem gerenciar avisos.");
    return;
  }

  const sub = interaction.options.getSubcommand();
  if (sub === "diario") {
    await handleCreate(interaction, repository, timezone, nowMs, "daily");
    return;
  }
  if (sub === "unico") {
    await handleCreate(interaction, repository, timezone, nowMs, "once");
    return;
  }
  if (sub === "listar") {
    await handleList(interaction, repository);
    return;
  }
  if (sub === "pausar") {
    await handlePause(interaction, repository, true, nowMs);
    return;
  }
  if (sub === "retomar") {
    await handlePause(interaction, repository, false, nowMs);
    return;
  }
  if (sub === "excluir") {
    await handleDelete(interaction, repository);
  }
}

async function handleCreate(
  interaction: ChatInputCommandInteraction,
  repository: NoticeRepository,
  timezone: string,
  nowMs: number,
  scheduleType: ScheduleType,
): Promise<void> {
  const message = interaction.options.getString("mensagem", true);
  const timesRaw = interaction.options.getString("horario", true);
  const dateRaw = scheduleType === "once" ? interaction.options.getString("data", true) : null;
  const channel = (interaction.options.getChannel("canal") ?? interaction.channel) as GuildTextBasedChannel | null;

  if (!channel || !("send" in channel) || !interaction.guild) {
    await replyEphemeral(interaction, "Escolha um canal de texto válido para o aviso.");
    return;
  }

  const access = await resolveBotChannelAccess(interaction.guild, channel.id);
  if (access.access === "denied") {
    await replyEphemeral(
      interaction,
      `O bot não consegue enviar mensagens em <#${channel.id}>. Abra as permissões desse canal e permita **Ver canal** e **Enviar mensagens** para o cargo do bot.`,
    );
    return;
  }

  const validated = validateCreateNotice({
    message,
    scheduleType,
    timesRaw,
    dateRaw,
    timezone,
    nowMs,
  });

  if (!validated.ok) {
    await replyEphemeral(interaction, validated.error);
    return;
  }

  const created = repository.create({
    guildId: interaction.guildId!,
    channelId: channel.id,
    message: validated.value.message,
    scheduleType: validated.value.scheduleType,
    times: validated.value.times,
    onceDate: validated.value.onceDate,
    timezone: validated.value.timezone,
    createdBy: interaction.user.id,
    nowMs,
  });

  await replyEphemeral(interaction, formatCreated(created, channel.id));
}

async function handleList(
  interaction: ChatInputCommandInteraction,
  repository: NoticeRepository,
): Promise<void> {
  const notices = repository.listByGuild(interaction.guildId!);
  if (notices.length === 0) {
    await replyEphemeral(interaction, "Nenhum aviso cadastrado neste servidor.");
    return;
  }

  const header = "Avisos deste servidor:";
  const lines: string[] = [header];
  for (const notice of notices) {
    const line = formatNoticeLine(notice);
    const next = [...lines, line].join("\n");
    if (next.length > 1900) {
      lines.push("…lista cortada. Use os IDs já mostrados ou exclua avisos antigos.");
      break;
    }
    lines.push(line);
  }
  await replyEphemeral(interaction, lines.join("\n"));
}

async function handlePause(
  interaction: ChatInputCommandInteraction,
  repository: NoticeRepository,
  paused: boolean,
  nowMs: number,
): Promise<void> {
  const id = interaction.options.getInteger("id", true);
  const updated = repository.setPaused(interaction.guildId!, id, paused, nowMs);
  if (!updated) {
    await replyEphemeral(interaction, `Aviso #${id} não encontrado.`);
    return;
  }
  if (updated.status === "completed" || updated.status === "expired") {
    await replyEphemeral(
      interaction,
      `Aviso #${id} já está ${statusLabel(updated.status)} e não pode ser alterado.`,
    );
    return;
  }
  await replyEphemeral(interaction, paused ? `Aviso #${id} pausado.` : `Aviso #${id} retomado.`);
}

async function handleDelete(
  interaction: ChatInputCommandInteraction,
  repository: NoticeRepository,
): Promise<void> {
  const id = interaction.options.getInteger("id", true);
  const deleted = repository.delete(interaction.guildId!, id);
  await replyEphemeral(interaction, deleted ? `Aviso #${id} excluído.` : `Aviso #${id} não encontrado.`);
}

async function replyEphemeral(interaction: ChatInputCommandInteraction, content: string): Promise<void> {
  await interaction.reply({ content, flags: MessageFlags.Ephemeral });
}

function formatCreated(notice: Notice, channelId: string): string {
  const when =
    notice.scheduleType === "once"
      ? `uma vez em ${formatOnceDate(notice)} às ${notice.times[0]}`
      : `todos os dias às ${notice.times.join(", ")}`;
  return `Aviso #${notice.id} criado: ${when} em <#${channelId}>.`;
}

function formatNoticeLine(notice: Notice): string {
  const when =
    notice.scheduleType === "once"
      ? `única ${formatOnceDate(notice)} ${notice.times[0]}`
      : `diário ${notice.times.join(", ")}`;
  return `#${notice.id} · ${statusLabel(notice.status)} · ${when} · <#${notice.channelId}> · ${truncate(notice.message, 80)}`;
}

function formatOnceDate(notice: Notice): string {
  if (!notice.onceDate) {
    return "?";
  }
  const parsed = parseDateIso(notice.onceDate);
  return parsed ? formatDateBr(parsed) : notice.onceDate;
}

function statusLabel(status: Notice["status"]): string {
  switch (status) {
    case "active":
      return "ativo";
    case "paused":
      return "pausado";
    case "completed":
      return "enviado";
    case "expired":
      return "expirado";
  }
}

function truncate(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max - 1)}…`;
}
