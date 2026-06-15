import {
  type ChatInputCommandInteraction,
  Message,
  type Guild,
  PermissionFlagsBits,
} from "discord.js";
import { loadState } from "../storage.js";
import { startCampaign, isRunning } from "../campaign.js";
import { logger } from "../../lib/logger.js";

export async function handleStartDm(
  ctx: ChatInputCommandInteraction | Message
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
    const msg =
      "A DM campaign is already running. Use `/stopdm` or `!stopdm` to stop it first.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const state = await loadState();

  if (!state.inviteLink) {
    const msg =
      "No invite link set. Use `/setinvite <link>` or `!setinvite <link>` first.";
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

  const msg =
    `Starting DM campaign!\n` +
    `Invite link: <${state.inviteLink}>\n` +
    `Fetching members... this may take a moment.\n\n` +
    `Use \`/status\` to check progress, \`/stopdm\` to stop.`;

  if (ctx instanceof Message) await ctx.reply(msg);
  else await ctx.reply({ content: msg, ephemeral: false });

  startCampaign(guild, state.inviteLink, state.customMessage).catch((err) => {
    logger.error({ err }, "Campaign error");
    if (ctx.channel && "send" in ctx.channel) {
      ctx.channel
        .send(`Campaign error: ${err instanceof Error ? err.message : String(err)}`)
        .catch(() => {});
    }
  });
}
