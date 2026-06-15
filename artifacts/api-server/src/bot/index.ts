import {
  Client,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type Interaction,
} from "discord.js";
import { logger } from "../lib/logger.js";
import { loadState } from "./storage.js";
import { initWorkers } from "./workers.js";
import { setDiscordClient } from "./client-ref.js";
import { handleHelp } from "./commands/help.js";
import { handleSetInvite } from "./commands/setinvite.js";
import { handleSetMessage } from "./commands/setmessage.js";
import { handleStartDm } from "./commands/startdm.js";
import { handleStopDm } from "./commands/stopdm.js";
import { handleStatus } from "./commands/status.js";
import { handleAddBot } from "./commands/addbot.js";
import { handleRemoveBot } from "./commands/removebot.js";
import { handleBots } from "./commands/bots.js";
import { handleLog } from "./commands/log.js";
import { handleProgress } from "./commands/progress.js";

const PREFIX = process.env["BOT_PREFIX"] || "!";

const slashCommands = [
  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show all available commands"),

  new SlashCommandBuilder()
    .setName("setinvite")
    .setDescription("Set the invite link for your new server")
    .addStringOption((o) =>
      o.setName("link").setDescription("Discord invite URL").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("setmessage")
    .setDescription("Set a custom DM message (invite link is appended automatically)")
    .addStringOption((o) =>
      o.setName("text").setDescription("Custom message text").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("addbot")
    .setDescription("Add a worker bot token (up to 3 extra bots) — response is private")
    .addStringOption((o) =>
      o.setName("token").setDescription("Bot token from Discord Developer Portal").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("removebot")
    .setDescription("Remove a worker bot by index")
    .addIntegerOption((o) =>
      o.setName("index").setDescription("Worker bot index (1 = first worker added)").setRequired(true).setMinValue(1)
    ),

  new SlashCommandBuilder()
    .setName("bots")
    .setDescription("Show all connected bots and their status"),

  new SlashCommandBuilder()
    .setName("startdm")
    .setDescription("Start DMing all members with the invite link"),

  new SlashCommandBuilder()
    .setName("stopdm")
    .setDescription("Stop the running DM campaign"),

  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Show current campaign progress"),

  new SlashCommandBuilder()
    .setName("log")
    .setDescription("Show recent DM log entries")
    .addStringOption((o) =>
      o
        .setName("filter")
        .setDescription("Filter by result type")
        .setRequired(false)
        .addChoices(
          { name: "All", value: "all" },
          { name: "Sent", value: "sent" },
          { name: "Skipped (DMs off)", value: "skipped" },
          { name: "Failed", value: "failed" }
        )
    ),

  new SlashCommandBuilder()
    .setName("progress")
    .setDescription("Show a live campaign progress bar that updates every 10 seconds"),
].map((cmd) => cmd.toJSON());

async function registerSlashCommands(token: string, clientId: string): Promise<void> {
  const rest = new REST({ version: "10" }).setToken(token);
  try {
    await rest.put(Routes.applicationCommands(clientId), { body: slashCommands });
    logger.info("Slash commands registered globally");
  } catch (err) {
    logger.error({ err }, "Failed to register slash commands");
  }
}

async function handleSlash(
  interaction: ChatInputCommandInteraction,
  primaryClient: Client
): Promise<void> {
  const { commandName } = interaction;
  if (commandName === "help") return handleHelp(interaction);
  if (commandName === "setinvite")
    return handleSetInvite(interaction, interaction.options.getString("link", true));
  if (commandName === "setmessage")
    return handleSetMessage(interaction, interaction.options.getString("text", true));
  if (commandName === "addbot")
    return handleAddBot(interaction, interaction.options.getString("token", true));
  if (commandName === "removebot")
    return handleRemoveBot(interaction, interaction.options.getInteger("index", true));
  if (commandName === "bots") return handleBots(interaction);
  if (commandName === "startdm") return handleStartDm(interaction, primaryClient);
  if (commandName === "stopdm") return handleStopDm(interaction);
  if (commandName === "status") return handleStatus(interaction);
  if (commandName === "log") {
    const filter = interaction.options.getString("filter") as
      | "sent" | "skipped" | "failed" | "all" | null;
    return handleLog(interaction, filter ?? "all");
  }
  if (commandName === "progress") return handleProgress(interaction);
}

export async function startBot(): Promise<void> {
  const token = process.env["DISCORD_BOT_TOKEN"];
  if (!token) {
    logger.warn("DISCORD_BOT_TOKEN not set — bot will not start");
    return;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel, Partials.Message],
  });

  client.once("ready", async (c) => {
    logger.info({ tag: c.user.tag }, "Primary bot logged in");
    setDiscordClient(client);
    await registerSlashCommands(token, c.user.id);

    const state = await loadState();
    if (state.workerTokens.length > 0) {
      logger.info({ count: state.workerTokens.length }, "Initializing saved worker bots...");
      initWorkers(state.workerTokens).catch((err) =>
        logger.error({ err }, "Failed to init worker bots on startup")
      );
    }
  });

  client.on("interactionCreate", async (interaction: Interaction) => {
    if (!interaction.isChatInputCommand()) return;
    try {
      await handleSlash(interaction, client);
    } catch (err) {
      logger.error({ err, command: interaction.commandName }, "Slash command error");
      const msg = "An error occurred.";
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content: msg, ephemeral: true }).catch(() => {});
      } else {
        await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
      }
    }
  });

  client.on("messageCreate", async (message) => {
    if (message.author.bot) return;
    if (!message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const command = args.shift()?.toLowerCase();

    try {
      if (command === "help") return void handleHelp(message);
      if (command === "setinvite") return void handleSetInvite(message, args.join(" "));
      if (command === "setmessage") return void handleSetMessage(message, args.join(" "));
      if (command === "addbot") return void handleAddBot(message, args.join(" "));
      if (command === "removebot") {
        const idx = parseInt(args[0] ?? "", 10);
        return void handleRemoveBot(message, isNaN(idx) ? 0 : idx);
      }
      if (command === "bots") return void handleBots(message);
      if (command === "startdm") return void handleStartDm(message, client);
      if (command === "stopdm") return void handleStopDm(message);
      if (command === "status") return void handleStatus(message);
      if (command === "log") {
        const filter = args[0] as "sent" | "skipped" | "failed" | "all" | undefined;
        const validFilters = ["sent", "skipped", "failed", "all"];
        return void handleLog(message, filter && validFilters.includes(filter) ? filter : "all");
      }
      if (command === "progress") return void handleProgress(message);
    } catch (err) {
      logger.error({ err, command }, "Prefix command error");
      await message.reply("An error occurred.").catch(() => {});
    }
  });

  await client.login(token);
}
