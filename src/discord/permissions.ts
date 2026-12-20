import { PermissionFlagsBits, type GuildMember, type PermissionsBitField } from "discord.js";

export function isAdministrator(
  member: GuildMember | { permissions: PermissionsBitField | string | null } | null,
): boolean {
  if (!member || member.permissions === null) {
    return false;
  }
  if (typeof member.permissions === "string") {
    return false;
  }
  return member.permissions.has(PermissionFlagsBits.Administrator);
}
