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
import { handleHelp } from "./commands/help.js";
import { handleSetInvite } from "./commands/setinvite.js";
import { handleSetMessage } from "./commands/setmessage.js";
import { handleStartDm } from "./commands/startdm.js";
import { handleStopDm } from "./commands/stopdm.js";
import { handleStatus } from "./commands/status.js";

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
      o.setName("text").setDescription("Custom message text (max 1500 chars)").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("startdm")
    .setDescription("Start DMing all members with the invite link"),

  new SlashCommandBuilder()
    .setName("stopdm")
    .setDescription("Stop the running DM campaign"),

  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Show current campaign progress"),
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

async function handleSlash(interaction: ChatInputCommandInteraction): Promise<void> {
  const { commandName } = interaction;
  if (commandName === "help") return handleHelp(interaction);
  if (commandName === "setinvite") {
    return handleSetInvite(interaction, interaction.options.getString("link", true));
  }
  if (commandName === "setmessage") {
    return handleSetMessage(interaction, interaction.options.getString("text", true));
  }
  if (commandName === "startdm") return handleStartDm(interaction);
  if (commandName === "stopdm") return handleStopDm(interaction);
  if (commandName === "status") return handleStatus(interaction);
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
    logger.info({ tag: c.user.tag }, "Bot logged in");
    await registerSlashCommands(token, c.user.id);
  });

  client.on("interactionCreate", async (interaction: Interaction) => {
    if (!interaction.isChatInputCommand()) return;
    try {
      await handleSlash(interaction);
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
      if (command === "setinvite") {
        const link = args.join(" ");
        return void handleSetInvite(message, link);
      }
      if (command === "setmessage") {
        const text = args.join(" ");
        return void handleSetMessage(message, text);
      }
      if (command === "startdm") return void handleStartDm(message);
      if (command === "stopdm") return void handleStopDm(message);
      if (command === "status") return void handleStatus(message);
    } catch (err) {
      logger.error({ err, command }, "Prefix command error");
      await message.reply("An error occurred.").catch(() => {});
    }
  });

  await client.login(token);
}
