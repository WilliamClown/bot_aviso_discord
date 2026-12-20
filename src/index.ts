import "dotenv/config";
import {
  ChannelType,
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  type TextChannel,
} from "discord.js";
import { loadConfig } from "./config.js";
import { openDatabase } from "./db/database.js";
import { NoticeRepository } from "./db/notice-repository.js";
import { handleAvisoCommand } from "./discord/commands.js";
import { registerCommands } from "./discord/register-commands.js";
import { dispatchDueNotices } from "./scheduler/dispatcher.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const db = openDatabase(config.databasePath);
  const repository = new NoticeRepository(db);

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });
  let schedulerTimer: NodeJS.Timeout | null = null;
  let shuttingDown = false;

  client.once(Events.ClientReady, async (readyClient) => {
    await registerCommands({
      token: config.token,
      clientId: config.clientId,
      guildId: config.guildId,
    });
    console.log(`Bot conectado como ${readyClient.user.tag}`);

    const tick = async () => {
      if (shuttingDown) {
        return;
      }
      try {
        const report = await dispatchDueNotices(repository, {
          send: async (channelId, message) => {
            const channel = await readyClient.channels.fetch(channelId);
            if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement)) {
              throw new Error(`Canal ${channelId} indisponível.`);
            }
            await (channel as TextChannel).send({
              content: message,
              allowedMentions: { parse: ["users", "roles", "everyone"] },
            });
          },
        }, Date.now());

        if (report.sent.length || report.expired.length || report.failed.length) {
          console.log("Scheduler", report);
        }
      } catch (error) {
        console.error("Falha no ciclo do scheduler", error);
      }
    };

    await tick();
    schedulerTimer = setInterval(() => {
      void tick();
    }, config.schedulerIntervalMs);
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "aviso") {
      return;
    }
    try {
      await handleAvisoCommand(interaction, repository, config.timezone);
    } catch (error) {
      console.error("Falha ao tratar comando", error);
      const content = "Não foi possível concluir o comando.";
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
      } else {
        await interaction.reply({ content, flags: MessageFlags.Ephemeral });
      }
    }
  });

  const shutdown = () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
    }
    client.destroy();
    db.close();
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  await client.login(config.token);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
