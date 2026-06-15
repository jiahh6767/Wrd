import {
  type ChatInputCommandInteraction,
  Message,
  EmbedBuilder,
} from "discord.js";

const helpEmbed = new EmbedBuilder()
  .setTitle("Invite Bot — Commands")
  .setColor(0x5865f2)
  .setDescription("DM your old server members with your new server invite link.")
  .addFields(
    {
      name: "`/setinvite` · `!setinvite <link>`",
      value: "Set the invite link for your new server. *(Admin only)*",
    },
    {
      name: "`/setmessage` · `!setmessage <text>`",
      value:
        "Set a custom DM message (the invite link is appended automatically). *(Admin only)*",
    },
    {
      name: "`/startdm` · `!startdm`",
      value:
        "Start DMing all members in this server with the invite link. *(Admin only)*",
    },
    {
      name: "`/stopdm` · `!stopdm`",
      value: "Stop an in-progress DM campaign. *(Admin only)*",
    },
    {
      name: "`/status` · `!status`",
      value: "Show the current campaign progress.",
    },
    {
      name: "`/help` · `!help`",
      value: "Show this message.",
    }
  )
  .setFooter({ text: "Rate: ~1 DM/sec to respect Discord limits" });

export async function handleHelp(
  ctx: ChatInputCommandInteraction | Message
): Promise<void> {
  if ("reply" in ctx && typeof ctx.reply === "function") {
    if (ctx instanceof Message) {
      await ctx.reply({ embeds: [helpEmbed] });
    } else {
      await ctx.reply({ embeds: [helpEmbed], ephemeral: true });
    }
  }
}
