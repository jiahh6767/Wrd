import {
  type ChatInputCommandInteraction,
  Message,
  PermissionFlagsBits,
} from "discord.js";
import { stopCampaign, isRunning } from "../campaign.js";

export async function handleStopDm(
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

  if (!isRunning()) {
    const msg = "No campaign is currently running.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  stopCampaign();
  const msg = "Campaign stopped. Use `/status` to see final results.";
  if (ctx instanceof Message) await ctx.reply(msg);
  else await ctx.reply({ content: msg, ephemeral: true });
}
