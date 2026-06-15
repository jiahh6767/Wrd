import {
  type ChatInputCommandInteraction,
  Message,
  EmbedBuilder,
} from "discord.js";
import { readRecentLog } from "../invite-log.js";

const STATUS_LABEL: Record<string, string> = {
  sent: "[sent]",
  skipped: "[skip]",
  failed: "[fail]",
};

export async function handleLog(
  ctx: ChatInputCommandInteraction | Message,
  filter?: "sent" | "skipped" | "failed" | "all"
): Promise<void> {
  const entries = await readRecentLog(50);

  const effectiveFilter = filter ?? "all";
  const filtered =
    effectiveFilter === "all"
      ? entries
      : entries.filter((e) => e.status === effectiveFilter);

  const shown = filtered.slice(-25);

  const embed = new EmbedBuilder()
    .setTitle(`Invite Log${effectiveFilter !== "all" ? ` — ${effectiveFilter}` : ""}`)
    .setColor(0x5865f2);

  if (shown.length === 0) {
    embed.setDescription("No log entries yet. Run a campaign with `/startdm` first.");
  } else {
    const lines = shown.map((e) => {
      const time = new Date(e.time).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      const bot = `B${e.botIndex + 1}`;
      const label = STATUS_LABEL[e.status] ?? "[?]";
      return `${label} \`${time}\` [${bot}] **${e.username}**${e.error ? ` — \`${e.error.slice(0, 40)}\`` : ""}`;
    });

    const body = lines.join("\n");

    if (body.length <= 4000) {
      embed.setDescription(body);
    } else {
      embed.setDescription(lines.slice(-15).join("\n"));
    }

    const total = entries.length;
    const sent = entries.filter((e) => e.status === "sent").length;
    const skipped = entries.filter((e) => e.status === "skipped").length;
    const failed = entries.filter((e) => e.status === "failed").length;

    embed.setFooter({
      text: `Total logged: ${total} | ${sent} sent, ${skipped} skipped, ${failed} failed${shown.length < filtered.length ? ` | Showing last 25 of ${filtered.length}` : ""}`,
    });
  }

  if (ctx instanceof Message) {
    await ctx.reply({ embeds: [embed] });
  } else {
    await ctx.reply({ embeds: [embed], ephemeral: true });
  }
}
