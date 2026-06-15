import {
  type ChatInputCommandInteraction,
  Message,
  EmbedBuilder,
} from "discord.js";
import { loadState } from "../storage.js";
import { isRunning, getStats } from "../campaign.js";

function formatDuration(start: string, end: string | null): string {
  const ms = (end ? new Date(end) : new Date()).getTime() - new Date(start).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

export async function handleStatus(
  ctx: ChatInputCommandInteraction | Message
): Promise<void> {
  const liveStats = getStats();
  const state = await loadState();
  const stats = liveStats ?? state.lastCampaign;

  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle("Campaign Status");

  if (!stats) {
    embed
      .setDescription("No campaign has been run yet.")
      .addFields({
        name: "Invite Link",
        value: state.inviteLink ? `<${state.inviteLink}>` : "*Not set*",
      });
  } else {
    const statusLabel: Record<string, string> = {
      running: "RUNNING",
      stopped: "STOPPED",
      completed: "COMPLETED",
      idle: "IDLE",
    };

    const pct =
      stats.total > 0
        ? Math.round(((stats.sent + stats.failed + stats.skipped) / stats.total) * 100)
        : 0;

    const bar = buildProgressBar(pct);

    embed
      .setDescription(
        `**${statusLabel[stats.status] ?? stats.status.toUpperCase()}**\n\n${bar} ${pct}%`
      )
      .addFields(
        { name: "Total Members", value: String(stats.total), inline: true },
        { name: "Sent", value: String(stats.sent), inline: true },
        { name: "Skipped (DMs off)", value: String(stats.skipped), inline: true },
        { name: "Failed", value: String(stats.failed), inline: true },
        {
          name: "Elapsed",
          value: formatDuration(stats.startedAt, stats.finishedAt),
          inline: true,
        },
        {
          name: "Invite Link",
          value: state.inviteLink ? `<${state.inviteLink}>` : "*Not set*",
          inline: false,
        }
      );

    if (isRunning() && stats.total > 0) {
      const remaining = stats.total - stats.sent - stats.failed - stats.skipped;
      const etaSecs = remaining * 1.2;
      const etaMin = Math.ceil(etaSecs / 60);
      embed.setFooter({ text: `~${etaMin} minute(s) remaining` });
    }
  }

  if (ctx instanceof Message) {
    await ctx.reply({ embeds: [embed] });
  } else {
    await ctx.reply({ embeds: [embed], ephemeral: true });
  }
}

function buildProgressBar(pct: number): string {
  const filled = Math.round(pct / 10);
  const empty = 10 - filled;
  return `[${"█".repeat(filled)}${"░".repeat(empty)}]`;
}
