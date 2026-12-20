import {
  PermissionFlagsBits,
  type Guild,
  type GuildBasedChannel,
  type GuildMember,
  type PermissionsBitField,
} from "discord.js";

export type ChannelAccess = "ok" | "denied" | "unknown";

export function evaluateBotChannelAccess(
  permissions: PermissionsBitField | null | undefined,
): ChannelAccess {
  if (!permissions) {
    return "unknown";
  }
  if (
    permissions.has(PermissionFlagsBits.Administrator) ||
    (permissions.has(PermissionFlagsBits.ViewChannel) &&
      permissions.has(PermissionFlagsBits.SendMessages))
  ) {
    return "ok";
  }
  return "denied";
}

export async function resolveBotChannelAccess(
  guild: Guild,
  channelId: string,
): Promise<{ access: ChannelAccess; channel: GuildBasedChannel | null }> {
  const me: GuildMember = guild.members.me ?? (await guild.members.fetchMe());
  const channel = await guild.channels.fetch(channelId);
  if (!channel || !("permissionsFor" in channel)) {
    return { access: "denied", channel: null };
  }

  let permissions = channel.permissionsFor(me);
  if (!permissions) {
    await guild.roles.fetch();
    permissions = channel.permissionsFor(me);
  }

  return {
    access: evaluateBotChannelAccess(permissions),
    channel,
  };
}
