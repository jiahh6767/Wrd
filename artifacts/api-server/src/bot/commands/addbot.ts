import {
  type ChatInputCommandInteraction,
  Message,
  PermissionFlagsBits,
} from "discord.js";
import { loadState, saveState } from "../storage.js";
import { validateToken, initWorkers } from "../workers.js";
import { logger } from "../../lib/logger.js";

const MAX_WORKERS = 4;

export async function handleAddBot(
  ctx: ChatInputCommandInteraction | Message,
  token: string
): Promise<void> {
  const member =
    ctx instanceof Message ? ctx.member : ctx.guild?.members.cache.get(ctx.user.id);

  const hasPermission =
    member?.permissions.has(PermissionFlagsBits.Administrator);

  if (!hasPermission) {
    const msg = "You need **Administrator** permission to add worker bots.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const trimmed = token.trim();
  if (!trimmed) {
    const msg = "Please provide a bot token.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const state = await loadState();

  if (state.workerTokens.length >= MAX_WORKERS - 1) {
    const msg = `You already have ${state.workerTokens.length} worker bot(s) added (max ${MAX_WORKERS - 1} additional bots on top of the primary).`;
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  if (ctx instanceof Message) {
    await ctx.delete().catch(() => {});
  }

  let botInfo: { id: string; username: string };
  try {
    botInfo = await validateToken(trimmed);
  } catch (err) {
    logger.error({ err }, "Invalid bot token submitted");
    const msg = "Invalid token — could not authenticate with Discord. Double-check and try again.";
    if (ctx instanceof Message) {
      await ctx.author.send(msg).catch(() => {
        if (ctx.channel && "send" in ctx.channel) {
          void (ctx.channel as { send(m: string): Promise<unknown> })
            .send("Invalid bot token. Check your DMs.");
        }
      });
    } else {
      await ctx.reply({ content: msg, ephemeral: true });
    }
    return;
  }

  const primaryToken = process.env["DISCORD_BOT_TOKEN"] ?? "";
  if (trimmed === primaryToken || state.workerTokens.includes(trimmed)) {
    const msg = "That token is already registered.";
    if (ctx instanceof Message) {
      await ctx.author.send(msg).catch(() => {});
    } else {
      await ctx.reply({ content: msg, ephemeral: true });
    }
    return;
  }

  state.workerTokens.push(trimmed);
  await saveState(state);

  try {
    await initWorkers(state.workerTokens);
  } catch (err) {
    logger.error({ err }, "Worker init failed after addbot");
  }

  const successMsg =
    `✅ Worker bot **${botInfo.username}** (index ${state.workerTokens.length}) added successfully!\n` +
    `Total bots active: **${state.workerTokens.length + 1}** (1 primary + ${state.workerTokens.length} workers)\n\n` +
    `⚠️ Make sure **${botInfo.username}** is also invited to your old server, otherwise it cannot DM members.`;

  if (ctx instanceof Message) {
    await ctx.author.send(successMsg).catch(() => {
      if (ctx.channel && "send" in ctx.channel) {
        void (ctx.channel as { send(m: string): Promise<unknown> })
          .send(`✅ Worker bot **${botInfo.username}** added. (Token hidden for security — check DMs for details.)`);
      }
    });
  } else {
    await ctx.reply({ content: successMsg, ephemeral: true });
  }
}
