import {
  type ChatInputCommandInteraction,
  Message,
  PermissionFlagsBits,
} from "discord.js";
import { loadState, saveState } from "../storage.js";

export async function handleSetMessage(
  ctx: ChatInputCommandInteraction | Message,
  text: string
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

  const trimmed = text.trim();
  if (trimmed.length === 0) {
    const msg = "Message cannot be empty.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  if (trimmed.length > 1500) {
    const msg = "Message is too long (max 1500 characters). The invite link will be appended automatically.";
    if (ctx instanceof Message) await ctx.reply(msg);
    else await ctx.reply({ content: msg, ephemeral: true });
    return;
  }

  const state = await loadState();
  state.customMessage = trimmed;
  await saveState(state);

  const msg = `Custom message set. Preview:\n\`\`\`\n${trimmed}\n\nJoin here: <your invite link>\n\`\`\``;
  if (ctx instanceof Message) await ctx.reply(msg);
  else await ctx.reply({ content: msg, ephemeral: true });
}
