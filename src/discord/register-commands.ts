import { REST, Routes } from "discord.js";
import { avisoCommand } from "./commands.js";

export async function registerCommands(input: {
  token: string;
  clientId: string;
  guildId: string | null;
}): Promise<void> {
  const rest = new REST({ version: "10" }).setToken(input.token);
  const body = [avisoCommand.toJSON()];

  if (input.guildId) {
    await rest.put(Routes.applicationGuildCommands(input.clientId, input.guildId), { body });
    return;
  }

  await rest.put(Routes.applicationCommands(input.clientId), { body });
}
