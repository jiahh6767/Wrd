import {
  type ChatInputCommandInteraction,
  Message,
  EmbedBuilder,
} from "discord.js";
import { loadState } from "../storage.js";
import { getWorkers } from "../workers.js";

export async function handleBots(
  ctx: ChatInputCommandInteraction | Message
): Promise<void> {
  const state = await loadState();
  const workers = getWorkers();

  const primaryToken = process.env["DISCORD_BOT_TOKEN"];
  const totalConfigured = (primaryToken ? 1 : 0) + state.workerTokens.length;

  const embed = new EmbedBuilder()
    .setTitle("Connected Bots")
    .setColor(0x5865f2)
    .setDescription(
      `**${totalConfigured}** bot(s) configured · **${workers.length + (primaryToken ? 1 : 0)}** online`
    );

  const fields: { name: string; value: string; inline: boolean }[] = [];

  if (primaryToken) {
    fields.push({
      name: "Bot 1 (Primary)",
      value: "Online — handles commands + DM chunk",
      inline: false,
    });
  } else {
    fields.push({
      name: "Bot 1 (Primary)",
      value: "OFFLINE — DISCORD_BOT_TOKEN not set",
      inline: false,
    });
  }

  for (let i = 0; i < state.workerTokens.length; i++) {
    const worker = workers.find((w) => w.index === i + 1);
    fields.push({
      name: `Bot ${i + 2} (Worker ${i + 1})`,
      value: worker
        ? `Online — **${worker.tag}**`
        : "Offline (restart to reconnect)",
      inline: false,
    });
  }

  if (fields.length === 1 && primaryToken) {
    fields.push({
      name: "No workers added",
      value: "Add up to 3 more bots with `/addbot` or `!addbot <token>` to run campaigns in parallel.",
      inline: false,
    });
  }

  embed.addFields(fields);

  if (workers.length > 0 || primaryToken) {
    const effectiveBots = workers.length + 1;
    const eta = Math.ceil((2000 / effectiveBots) * 1.2 / 60);
    embed.setFooter({
      text: `With ${effectiveBots} bot(s), a 2000-member campaign takes ~${eta} minutes`,
    });
  }

  if (ctx instanceof Message) {
    await ctx.reply({ embeds: [embed] });
  } else {
    await ctx.reply({ embeds: [embed], ephemeral: true });
  }
}
