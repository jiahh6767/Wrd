import {
  type ChatInputCommandInteraction,
  Message,
  PermissionFlagsBits,
} from "discord.js";
import { loadState, saveState } from "../storage.js";
import { initWorkers, destroyWorkers } from "../workers.js";
import { logger } from "../../lib/logger.js";

export async function handleRemoveBot(
  ctx: ChatInputCommandInteraction | Message,
  indexArg: number
): Promise<void> {
  const member =
    ctx instanceof Message ? ctx.member : ctx.guild?.members.cache.get(ctx.user.id);

  const hasPermission = member?.permissions.has(PermissionFlagsBits.Administrator);

  if (!hasPermission) {
    const msg = "You need **Administrator** permission to remove worker bots.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const state = await loadState();

  if (state.workerTokens.length === 0) {
    const msg = "No worker bots are configured.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  if (indexArg < 1 || indexArg > state.workerTokens.length || !Number.isInteger(indexArg)) {
    const msg = `Invalid index. Valid worker indices: 1–${state.workerTokens.length}. (Bot 1 is the primary and cannot be removed.)`;
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  state.workerTokens.splice(indexArg - 1, 1);
  await saveState(state);

  try {
    await destroyWorkers();
    if (state.workerTokens.length > 0) {
      await initWorkers(state.workerTokens);
    }
  } catch (err) {
    logger.error({ err }, "Error reinitializing workers after removal");
  }

  const msg =
    `Worker bot ${indexArg} removed. Remaining workers: **${state.workerTokens.length}**.\n` +
    `Total bots: **${state.workerTokens.length + 1}** (1 primary + ${state.workerTokens.length} workers)`;

  if (ctx instanceof Message) await ctx.reply(msg);
  else await ctx.reply({ content: msg, ephemeral: true });
}
