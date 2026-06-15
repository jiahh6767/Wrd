import {
  type ChatInputCommandInteraction,
  Message,
  EmbedBuilder,
} from "discord.js";

const helpEmbed = new EmbedBuilder()
  .setTitle("Invite Bot — Commands")
  .setColor(0x5865f2)
  .setDescription("DM your old server members with your new server invite link. Run up to 4 bots in parallel.")
  .addFields(
    {
      name: "**Setup**",
      value:
        "`/setinvite <link>` · `!setinvite <link>` — Set the new server invite URL *(Admin)*\n" +
        "`/setmessage <text>` · `!setmessage <text>` — Custom DM message, invite appended automatically *(Admin)*\n" +
        "`/addbot <token>` · `!addbot <token>` — Add a worker bot (up to 3 extra, message auto-deleted) *(Admin)*",
    },
    {
      name: "**Campaign**",
      value:
        "`/startdm` · `!startdm` — Start DMing all members in parallel *(Admin)*\n" +
        "`/stopdm` · `!stopdm` — Stop a running campaign *(Admin)*",
    },
    {
      name: "**Status & Logs**",
      value:
        "`/status` · `!status` — Live progress bar with ETA\n" +
        "`/bots` · `!bots` — Show all connected bots and their status\n" +
        "`/log [filter]` · `!log [sent|skipped|failed]` — Show recent DM log entries\n" +
        "`/help` · `!help` — Show this message",
    }
  )
  .setFooter({ text: "Rate: ~1 DM/sec per bot · 4 bots = ~4× faster · ~10 min for 2000 members" });

export async function handleHelp(
  ctx: ChatInputCommandInteraction | Message
): Promise<void> {
  if (ctx instanceof Message) {
    await ctx.reply({ embeds: [helpEmbed] });
  } else {
    await ctx.reply({ embeds: [helpEmbed], ephemeral: true });
  }
}
