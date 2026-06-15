import {
  type ChatInputCommandInteraction,
  type Client,
  Message,
  type Guild,
  PermissionFlagsBits,
} from "discord.js";
import { loadState } from "../storage.js";
import { startCampaign, isRunning } from "../campaign.js";
import { getWorkerClients, getWorkerCount } from "../workers.js";
import { logger } from "../../lib/logger.js";

export async function handleStartDm(
  ctx: ChatInputCommandInteraction | Message,
  primaryClient: Client
): Promise<void> {
  const member =
    ctx instanceof Message ? ctx.member : ctx.guild?.members.cache.get(ctx.user.id);

  const hasPermission =
    member?.permissions.has(PermissionFlagsBits.ManageGuild) ||
    member?.permissions.has(PermissionFlagsBits.Administrator);

  if (!hasPermission) {
    const msg = "You need **Manage Server** permission to use this command.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  if (isRunning()) {
    const msg = "A campaign is already running. Use `/stopdm` to stop it first.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const state = await loadState();

  if (!state.inviteLink) {
    const msg = "No invite link set. Use `/setinvite <link>` first.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const guild = ctx.guild as Guild;
  if (!guild) {
    const msg = "This command must be used inside a server.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const workerClients = getWorkerClients();
  const totalBots = 1 + workerClients.length;
  const eta = Math.ceil((2000 / totalBots) * 1.2 / 60);

  const msg =
    `🚀 **Starting DM campaign!**\n` +
    `Invite link: <${state.inviteLink}>\n` +
    `Active bots: **${totalBots}** (${workerClients.length > 0 ? `1 primary + ${workerClients.length} worker(s)` : "1 primary only — use \`/addbot\` to add more"})\n` +
    `Estimated time for 2000 members: **~${eta} min**\n\n` +
    `Members will be split evenly across all bots. Use \`/status\` to track progress.`;

  if (ctx instanceof Message) await ctx.reply(msg);
  else await ctx.reply({ content: msg });

  startCampaign(guild, primaryClient, workerClients, state.inviteLink, state.customMessage).catch(
    (err) => {
      logger.error({ err }, "Campaign error");
      if (ctx.channel && "send" in ctx.channel) {
        ctx.channel
          .send(`❌ Campaign error: ${err instanceof Error ? err.message : String(err)}`)
          .catch(() => {});
      }
    }
  );
}
