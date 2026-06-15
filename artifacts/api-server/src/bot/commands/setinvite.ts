import {
  type ChatInputCommandInteraction,
  Message,
  PermissionFlagsBits,
} from "discord.js";
import { loadState, saveState } from "../storage.js";

function isValidInviteLink(link: string): boolean {
  return /^https?:\/\/(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/\S+/.test(
    link.trim()
  );
}

export async function handleSetInvite(
  ctx: ChatInputCommandInteraction | Message,
  link: string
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

  const trimmed = link.trim();
  if (!isValidInviteLink(trimmed)) {
    const msg =
      "Invalid invite link. Please use a valid Discord invite URL (e.g. `https://discord.gg/abc123`).";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const state = await loadState();
  state.inviteLink = trimmed;
  await saveState(state);

  const msg = `Invite link set to: <${trimmed}>`;
  if (ctx instanceof Message) await ctx.reply(msg);
  else await ctx.reply({ content: msg, ephemeral: true });
}
