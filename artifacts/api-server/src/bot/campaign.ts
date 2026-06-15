import { type Client, type Guild, type GuildMember } from "discord.js";
import { loadState, saveState, type CampaignStats } from "./storage.js";
import { writeLogEntry } from "./invite-log.js";
import { logger } from "../lib/logger.js";

let abortController: AbortController | null = null;
let currentStats: CampaignStats | null = null;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function chunkArray<T>(arr: T[], n: number): T[][] {
  if (n <= 1) return [arr];
  const size = Math.ceil(arr.length / n);
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export function isRunning(): boolean {
  return abortController !== null && !abortController.signal.aborted;
}

export function getStats(): CampaignStats | null {
  return currentStats;
}

export function stopCampaign(): boolean {
  if (!abortController || abortController.signal.aborted) return false;
  abortController.abort();
  return true;
}

async function processChunk(
  client: Client,
  botIndex: number,
  members: GuildMember[],
  dmMessage: string,
  signal: AbortSignal
): Promise<void> {
  for (const member of members) {
    if (signal.aborted) break;

    try {
      const user = await client.users.fetch(member.id);
      await user.send(dmMessage);

      currentStats!.sent++;
      logger.info({ user: member.user.tag, bot: botIndex }, "DM sent");

      await writeLogEntry({
        time: new Date().toISOString(),
        userId: member.id,
        username: member.user.tag,
        status: "sent",
        botIndex,
      });
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err
          ? (err as { code: number }).code
          : null;

      if (code === 50007) {
        currentStats!.skipped++;
        logger.info({ user: member.user.tag, bot: botIndex }, "DM skipped — DMs disabled");
        await writeLogEntry({
          time: new Date().toISOString(),
          userId: member.id,
          username: member.user.tag,
          status: "skipped",
          botIndex,
        });
      } else {
        currentStats!.failed++;
        const errMsg = err instanceof Error ? err.message : String(err);
        logger.warn({ user: member.user.tag, bot: botIndex, err }, "DM failed");
        await writeLogEntry({
          time: new Date().toISOString(),
          userId: member.id,
          username: member.user.tag,
          status: "failed",
          botIndex,
          error: errMsg,
        });
      }
    }

    if (!signal.aborted) {
      await sleep(1200, signal);
    }
  }
}

export async function startCampaign(
  guild: Guild,
  primaryClient: Client,
  workerClients: Client[],
  inviteLink: string,
  customMessage: string | null
): Promise<void> {
  if (isRunning()) {
    throw new Error("A campaign is already running.");
  }

  abortController = new AbortController();
  const signal = abortController.signal;

  const dmMessage = customMessage
    ? `${customMessage}\n\nJoin here: ${inviteLink}`
    : `Hey! You're invited to join our new server.\n\n**Join here:** ${inviteLink}\n\n*This invite was sent by the server admin.*`;

  logger.info({ guild: guild.name }, "Fetching guild members...");

  let members;
  try {
    members = await guild.members.fetch();
  } catch {
    abortController = null;
    throw new Error(
      "Failed to fetch members. Make sure SERVER MEMBERS INTENT is enabled in the Discord Developer Portal."
    );
  }

  const humanMembers = [...members.values()].filter((m) => !m.user.bot);

  currentStats = {
    total: humanMembers.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    status: "running",
  };

  const state = await loadState();
  state.lastCampaign = currentStats;
  await saveState(state);

  const allClients = [primaryClient, ...workerClients];
  const chunks = chunkArray(humanMembers, allClients.length);

  logger.info(
    { total: humanMembers.length, bots: allClients.length },
    "Starting parallel DM campaign"
  );

  await Promise.all(
    chunks.map((chunk, i) =>
      processChunk(allClients[i], i, chunk, dmMessage, signal)
    )
  );

  if (currentStats.status === "running") {
    currentStats.status = signal.aborted ? "stopped" : "completed";
  }

  currentStats.finishedAt = new Date().toISOString();

  const finalState = await loadState();
  finalState.lastCampaign = currentStats;
  await saveState(finalState);

  logger.info(currentStats, "Campaign finished");

  abortController = null;
}
