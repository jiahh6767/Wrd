import {
  type ChatInputCommandInteraction,
  Message,
  type TextBasedChannel,
} from "discord.js";
import { isRunning, getStats } from "../campaign.js";
import { logger } from "../../lib/logger.js";

let activeInterval: ReturnType<typeof setInterval> | null = null;
let activeChannel: TextBasedChannel | null = null;
let activeMessageId: string | null = null;

function buildBar(sent: number, total: number, width = 22): string {
  if (total === 0) return `[${"░".repeat(width)}] 0%`;
  const pct = Math.min(sent / total, 1);
  const filled = Math.round(pct * width);
  return `[${"█".repeat(filled)}${"░".repeat(width - filled)}] ${Math.round(pct * 100)}%`;
}

function formatEta(sent: number, total: number, startedAt: string): string {
  if (sent === 0) return "calculating...";
  const elapsedSec = (Date.now() - new Date(startedAt).getTime()) / 1000;
  const rate = sent / elapsedSec;
  const remaining = total - sent;
  const etaSec = remaining / rate;
  if (!isFinite(etaSec) || etaSec < 0) return "—";
  if (etaSec < 60) return `~${Math.round(etaSec)}s`;
  const mins = Math.floor(etaSec / 60);
  const secs = Math.round(etaSec % 60);
  return `~${mins}m ${secs}s`;
}

function buildContent(): string {
  const stats = getStats();

  if (!stats) {
    return "```\nNo campaign data yet.\n```";
  }

  const { total, sent, failed, skipped, startedAt, finishedAt, status } = stats;
  const bar = buildBar(sent, total);

  const statusLabel =
    status === "running"
      ? `RUNNING  |  ETA: ${formatEta(sent, total, startedAt)}`
      : `${status.toUpperCase()}  |  Ended: ${
          finishedAt ? new Date(finishedAt).toUTCString() : "—"
        }`;

  const updatedAt = `Last updated: ${new Date().toUTCString()}`;

  return [
    "```",
    "Campaign Progress",
    "─────────────────────────────",
    bar,
    "",
    `Total    ${total}`,
    `Sent     ${sent}`,
    `Skipped  ${skipped}`,
    `Failed   ${failed}`,
    "",
    statusLabel,
    "─────────────────────────────",
    updatedAt,
    "```",
  ].join("\n");
}

async function startTracking(
  channel: TextBasedChannel,
  messageId: string
): Promise<void> {
  if (activeInterval) return;

  activeChannel = channel;
  activeMessageId = messageId;

  activeInterval = setInterval(async () => {
    try {
      const msg = await activeChannel!.messages.fetch(activeMessageId!);
      await msg.edit(buildContent());
    } catch (err) {
      logger.warn({ err }, "Progress message edit failed — stopping tracker");
      clearInterval(activeInterval!);
      activeInterval = null;
      activeChannel = null;
      activeMessageId = null;
      return;
    }

    if (!isRunning()) {
      // Do one final edit to show completed state, then stop
      try {
        const msg = await activeChannel!.messages.fetch(activeMessageId!);
        await msg.edit(buildContent());
      } catch {}
      clearInterval(activeInterval!);
      activeInterval = null;
      activeChannel = null;
      activeMessageId = null;
    }
  }, 10_000);
}

export async function handleProgress(
  ctx: ChatInputCommandInteraction | Message
): Promise<void> {
  const stats = getStats();

  if (!stats) {
    const text = "No campaign has been run yet. Use `!startdm` to begin.";
    if (ctx instanceof Message) await ctx.reply(text);
    else await ctx.reply({ content: text, ephemeral: true });
    return;
  }

  // If already tracking, just point to it
  if (activeInterval && activeChannel && activeMessageId) {
    const link = `https://discord.com/channels/${(ctx instanceof Message ? ctx.guildId : ctx.guildId) ?? "@me"}/${activeChannel.id}/${activeMessageId}`;
    const text = `Already tracking — see the live message: ${link}`;
    if (ctx instanceof Message) await ctx.reply(text);
    else await ctx.reply({ content: text, ephemeral: true });
    return;
  }

  const content = buildContent();

  if (ctx instanceof Message) {
    const sent = await ctx.reply(content);
    if (isRunning()) {
      await startTracking(sent.channel as TextBasedChannel, sent.id);
    }
  } else {
    await ctx.reply({ content });
    if (isRunning()) {
      const sent = await ctx.fetchReply();
      await startTracking(ctx.channel as TextBasedChannel, sent.id);
    }
  }
}
